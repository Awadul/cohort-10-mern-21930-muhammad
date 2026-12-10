import http from 'http';
import { expect } from 'chai';
import jwt from 'jsonwebtoken';
import { Socket } from 'socket.io';
import { initSocket, emitNoteChange, authenticateSocket } from '../../src/socket/noteSocket';
import User from '../../src/models/User';
import RevokedToken from '../../src/models/RevokedToken';
import { registerUser, logoutSession } from '../../src/services/authService';

describe('noteSocket', () => {
  beforeEach(async () => {
    await Promise.all([User.deleteMany({}), RevokedToken.deleteMany({})]);
  });

  it('initializes Socket.IO server and emits note changes to user room', async () => {
    const httpServer = http.createServer();
    const ioServer = initSocket(httpServer);

    const emitted: Array<{ room: string; event: string; payload: unknown }> = [];
    const originalTo = ioServer.to.bind(ioServer);
    ioServer.to = ((room: string) => {
      const chain = originalTo(room);
      return {
        ...chain,
        emit(event: string, payload: unknown) {
          emitted.push({ room, event, payload });
          return true;
        },
      };
    }) as typeof ioServer.to;

    emitNoteChange('user-123', 'note:created', { id: 'n1', title: 'Socket Note' });

    expect(emitted).to.have.lengthOf(1);
    expect(emitted[0]).to.deep.equal({
      room: 'user:user-123',
      event: 'note:created',
      payload: { id: 'n1', title: 'Socket Note' },
    });

    await ioServer.close();
    httpServer.close();
  });

  it('rejects unauthenticated and revoked tokens in authenticateSocket', async () => {
    const missingErr = await new Promise<Error | undefined>((resolve) => {
      void authenticateSocket({ handshake: { auth: {} } } as unknown as Socket, resolve);
    });
    expect(missingErr?.message).to.equal('Authentication required for real-time socket');

    const registered = await registerUser('Socket User', 'socket@example.com', 'Password123');
    await logoutSession(registered.token);

    const revokedErr = await new Promise<Error | undefined>((resolve) => {
      void authenticateSocket({ handshake: { auth: { token: registered.token } } } as unknown as Socket, resolve);
    });
    expect(revokedErr?.message).to.equal('Socket authentication token revoked');

    const freshToken = jwt.sign({ userId: registered.user.id, jti: 'fresh-jti' }, process.env.JWT_SECRET as string);
    const validSocket = { handshake: { auth: { token: freshToken } }, userId: '' } as unknown as Socket & { userId: string };
    const validErr = await new Promise<Error | undefined>((resolve) => {
      void authenticateSocket(validSocket, resolve);
    });
    expect(validErr).to.be.undefined;
    expect(validSocket.userId).to.equal(registered.user.id);
  });
});
