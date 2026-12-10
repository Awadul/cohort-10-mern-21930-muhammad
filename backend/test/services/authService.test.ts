import { expect } from 'chai';
import jwt from 'jsonwebtoken';
import User from '../../src/models/User';
import RefreshToken from '../../src/models/RefreshToken';
import RevokedToken from '../../src/models/RevokedToken';
import AppError from '../../src/utils/appError';
import {
  registerUser,
  loginUser,
  issueRefreshToken,
  refreshSession,
  logoutSession,
  isAccessTokenRevoked,
  hashToken,
} from '../../src/services/authService';

describe('Auth Service', () => {
  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      RefreshToken.deleteMany({}),
      RevokedToken.deleteMany({}),
    ]);
  });

  describe('registerUser', () => {
    it('creates a user, hashes password, and returns a valid JWT token', async () => {
      const result = await registerUser('Alice Doe', 'alice@example.com', 'SecurePassword123');

      expect(result).to.have.property('token');
      expect(result).to.have.property('user');
      expect(result.user.name).to.equal('Alice Doe');
      expect(result.user.email).to.equal('alice@example.com');
      expect(result.user).to.not.have.property('passwordHash');

      const decoded = jwt.verify(result.token, process.env.JWT_SECRET as string);
      expect(decoded).to.be.an('object');
      const payload = decoded as { email: string; userId: string };
      expect(payload.email).to.equal('alice@example.com');

      const savedUser = await User.findOne({ email: 'alice@example.com' });
      expect(savedUser).to.not.be.null;
      expect(savedUser!.passwordHash).to.not.equal('SecurePassword123');
    });

    it('throws a 409 conflict error when email is already registered', async () => {
      await registerUser('First User', 'duplicate@example.com', 'Password123');

      try {
        await registerUser('Second User', 'duplicate@example.com', 'Password123');
        expect.fail('Should have thrown an error');
      } catch (err: unknown) {
        expect(err).to.be.instanceOf(AppError);
        const appError = err as AppError;
        expect(appError.status).to.equal(409);
        expect(appError.message).to.equal('Email is already registered');
      }
    });

    it('throws a 400 bad request error when password is under 8 characters', async () => {
      try {
        await registerUser('Short Pass', 'short@example.com', 'pass');
        expect.fail('Should have thrown an error');
      } catch (err: unknown) {
        expect(err).to.be.instanceOf(AppError);
        const appError = err as AppError;
        expect(appError.status).to.equal(400);
        expect(appError.message).to.equal('Password must be at least 8 characters long');
      }
    });

    it('throws a 400 bad request error when password exceeds 72 bytes', async () => {
      const longPassword = 'A'.repeat(73);
      try {
        await registerUser('Long Pass', 'long@example.com', longPassword);
        expect.fail('Should have thrown an error');
      } catch (err: unknown) {
        expect(err).to.be.instanceOf(AppError);
        const appError = err as AppError;
        expect(appError.status).to.equal(400);
        expect(appError.message).to.equal('Password cannot exceed 72 bytes');
      }
    });
  });

  describe('loginUser', () => {
    beforeEach(async () => {
      await registerUser('Login Test User', 'logintest@example.com', 'ValidPassword123');
    });

    it('authenticates user with correct credentials and returns JWT token', async () => {
      const result = await loginUser('logintest@example.com', 'ValidPassword123');

      expect(result).to.have.property('token');
      expect(result.user.email).to.equal('logintest@example.com');
    });

    it('throws 401 error when password is incorrect', async () => {
      try {
        await loginUser('logintest@example.com', 'WrongPassword456');
        expect.fail('Should have thrown an error');
      } catch (err: unknown) {
        expect(err).to.be.instanceOf(AppError);
        const appError = err as AppError;
        expect(appError.status).to.equal(401);
        expect(appError.message).to.equal('Invalid email or password');
      }
    });

    it('throws 401 error when email is not registered', async () => {
      try {
        await loginUser('nonexistent@example.com', 'Password123');
        expect.fail('Should have thrown an error');
      } catch (err: unknown) {
        expect(err).to.be.instanceOf(AppError);
        const appError = err as AppError;
        expect(appError.status).to.equal(401);
        expect(appError.message).to.equal('Invalid email or password');
      }
    });

    it('throws 400 error when email is whitespace or empty after normalization', async () => {
      try {
        await loginUser('   ', 'Password123');
        expect.fail('Should have thrown an error');
      } catch (err: unknown) {
        expect(err).to.be.instanceOf(AppError);
        const appError = err as AppError;
        expect(appError.status).to.equal(400);
        expect(appError.message).to.equal('Email is required');
      }
    });
  });

  describe('refreshSession & logoutSession', () => {
    it('rotates refresh token and revokes the previous token', async () => {
      const registered = await registerUser('Refresh User', 'refresh@example.com', 'ValidPassword123');
      const { refreshToken: firstRefresh } = await issueRefreshToken(registered.user.id);

      const rotated = await refreshSession(firstRefresh);
      expect(rotated.token).to.be.a('string');
      expect(rotated.refreshToken).to.be.a('string');
      expect(rotated.refreshToken).to.not.equal(firstRefresh);
      expect(rotated.user.email).to.equal('refresh@example.com');

      const oldRecord = await RefreshToken.findOne({ tokenHash: hashToken(firstRefresh) });
      expect(oldRecord).to.not.be.null;
      expect(oldRecord!.revokedAt).to.not.be.null;
      expect(oldRecord!.replacedByHash).to.equal(hashToken(rotated.refreshToken));
    });

    it('detects refresh token reuse and revokes the entire token family', async () => {
      const registered = await registerUser('Reuse User', 'reuse@example.com', 'ValidPassword123');
      const { refreshToken: firstRefresh } = await issueRefreshToken(registered.user.id);
      const rotated = await refreshSession(firstRefresh);

      try {
        await refreshSession(firstRefresh);
        expect.fail('Should have thrown reuse detection error');
      } catch (err: unknown) {
        expect(err).to.be.instanceOf(AppError);
        expect((err as AppError).status).to.equal(401);
        expect((err as AppError).message).to.equal('Refresh token reuse detected; session revoked');
      }

      const secondRecord = await RefreshToken.findOne({ tokenHash: hashToken(rotated.refreshToken) });
      expect(secondRecord!.revokedAt).to.not.be.null;
    });

    it('rejects expired refresh tokens', async () => {
      const registered = await registerUser('Expired User', 'expired@example.com', 'ValidPassword123');
      const { refreshToken } = await issueRefreshToken(registered.user.id);
      await RefreshToken.updateOne(
        { tokenHash: hashToken(refreshToken) },
        { $set: { expiresAt: new Date(Date.now() - 1000) } }
      );

      try {
        await refreshSession(refreshToken);
        expect.fail('Should have thrown expired error');
      } catch (err: unknown) {
        expect(err).to.be.instanceOf(AppError);
        expect((err as AppError).status).to.equal(401);
        expect((err as AppError).message).to.equal('Refresh token expired');
      }
    });

    it('revokes both access token and refresh token family on logoutSession', async () => {
      const registered = await registerUser('Logout User', 'logout@example.com', 'ValidPassword123');
      const { refreshToken } = await issueRefreshToken(registered.user.id);

      await logoutSession(registered.token, refreshToken);

      const decoded = jwt.verify(registered.token, process.env.JWT_SECRET as string) as { jti?: string };
      const isRevoked = await isAccessTokenRevoked(registered.token, decoded.jti);
      expect(isRevoked).to.be.true;

      const storedRefresh = await RefreshToken.findOne({ tokenHash: hashToken(refreshToken) });
      expect(storedRefresh!.revokedAt).to.not.be.null;
    });
  });
});
