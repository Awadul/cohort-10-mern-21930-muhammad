import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { isAccessTokenRevoked, AccessTokenPayload } from '../services/authService';

export async function authMiddleware(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authorizationHeader = req.headers.authorization;
  if (!authorizationHeader || !authorizationHeader.startsWith('Bearer ')) {
    res.status(401).json({ success: false, error: 'No token provided' });
    return;
  }

  const token = authorizationHeader.split(' ')[1];
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET as string) as AccessTokenPayload;
    const isRevoked = await isAccessTokenRevoked(token, payload.jti);
    if (isRevoked) {
      res.status(401).json({ success: false, error: 'Token has been revoked' });
      return;
    }

    req.userId = payload.userId;
    next();
  } catch {
    res.status(401).json({ success: false, error: 'Invalid or expired token' });
  }
}

export default authMiddleware;
