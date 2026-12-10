import { expect } from 'chai';
import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { authMiddleware } from '../../src/middleware/authMiddleware';
import RevokedToken from '../../src/models/RevokedToken';
import { registerUser, logoutSession } from '../../src/services/authService';
import User from '../../src/models/User';

function createMockRes() {
  const resState: { statusCode: number; body: unknown } = { statusCode: 200, body: null };
  const res = {
    status(code: number) {
      resState.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      resState.body = payload;
      return this;
    },
  } as unknown as Response;
  return { res, resState };
}

describe('authMiddleware', () => {
  beforeEach(async () => {
    await Promise.all([User.deleteMany({}), RevokedToken.deleteMany({})]);
  });

  it('returns 401 when Authorization header is missing', async () => {
    const req = { headers: {} } as Request;
    const { res, resState } = createMockRes();
    let nextCalled = false;

    await authMiddleware(req, res, () => {
      nextCalled = true;
    });

    expect(nextCalled).to.be.false;
    expect(resState.statusCode).to.equal(401);
    expect(resState.body).to.deep.equal({ success: false, error: 'No token provided' });
  });

  it('returns 401 when token signature is invalid', async () => {
    const req = { headers: { authorization: 'Bearer invalid.jwt.token' } } as Request;
    const { res, resState } = createMockRes();
    let nextCalled = false;

    await authMiddleware(req, res, () => {
      nextCalled = true;
    });

    expect(nextCalled).to.be.false;
    expect(resState.statusCode).to.equal(401);
    expect(resState.body).to.deep.equal({ success: false, error: 'Invalid or expired token' });
  });

  it('returns 401 when token has been revoked', async () => {
    const registered = await registerUser('Middleware User', 'mw@example.com', 'Password123');
    await logoutSession(registered.token);

    const req = { headers: { authorization: `Bearer ${registered.token}` } } as Request;
    const { res, resState } = createMockRes();
    let nextCalled = false;

    await authMiddleware(req, res, () => {
      nextCalled = true;
    });

    expect(nextCalled).to.be.false;
    expect(resState.statusCode).to.equal(401);
    expect(resState.body).to.deep.equal({ success: false, error: 'Token has been revoked' });
  });

  it('attaches userId and calls next for a valid non-revoked token', async () => {
    const token = jwt.sign({ userId: '507f1f77bcf86cd799439011', jti: 'jti-123' }, process.env.JWT_SECRET as string);
    const req = { headers: { authorization: `Bearer ${token}` } } as Request;
    const { res } = createMockRes();
    let nextCalled = false;

    await authMiddleware(req, res, () => {
      nextCalled = true;
    });

    expect(nextCalled).to.be.true;
    expect(req.userId).to.equal('507f1f77bcf86cd799439011');
  });
});
