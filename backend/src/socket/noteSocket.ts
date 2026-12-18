import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import logger from '../utils/logger';
import { isAccessTokenRevoked, AccessTokenPayload } from '../services/authService';
import { getAllowedOrigins } from '../config/cors';

interface AuthenticatedSocket extends Socket {
  userId?: string;
}

let socketServerInstance: Server | null = null;

export async function authenticateSocket(
  socket: AuthenticatedSocket,
  next: (err?: Error) => void
): Promise<void> {
  const token = socket.handshake.auth?.token;
  if (!token || typeof token !== 'string') {
    next(new Error('Authentication required for real-time socket'));
    return;
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET as string) as AccessTokenPayload;
    if (await isAccessTokenRevoked(token, payload.jti)) {
      next(new Error('Socket authentication token revoked'));
      return;
    }
    socket.userId = payload.userId;
    next();
  } catch {
    next(new Error('Invalid socket authentication token'));
  }
}

export function initSocket(httpServer: HttpServer): Server {
  socketServerInstance = new Server(httpServer, {
    cors: {
      origin: getAllowedOrigins(),
      credentials: true,
    },
  });

  socketServerInstance.use((socket: AuthenticatedSocket, next) => {
    void authenticateSocket(socket, next);
  });

  socketServerInstance.on('connection', (socket: AuthenticatedSocket) => {
    socket.join(`user:${socket.userId}`);
    logger.info({ userId: socket.userId, socketId: socket.id }, 'Socket client connected');

    const tokenCheckInterval = setInterval(async () => {
      const socketToken = socket.handshake.auth?.token;
      try {
        const payload = jwt.verify(socketToken, process.env.JWT_SECRET as string) as AccessTokenPayload;
        if (await isAccessTokenRevoked(socketToken, payload.jti)) {
          throw new Error('Token revoked');
        }
      } catch (err: any) {
        logger.info({ userId: socket.userId, socketId: socket.id, err: err.message }, 'Socket token expired or revoked, disconnecting');
        clearInterval(tokenCheckInterval);
        socket.disconnect(true);
      }
    }, 60000);

    socket.on('disconnect', (reason) => {
      clearInterval(tokenCheckInterval);
      logger.info({ userId: socket.userId, reason }, 'Socket client disconnected');
    });
  });

  return socketServerInstance;
}

export function emitNoteChange(userId: string | object, eventName: string, noteData: unknown): void {
  if (socketServerInstance) {
    socketServerInstance.to(`user:${String(userId)}`).emit(eventName, noteData);
  }
}
