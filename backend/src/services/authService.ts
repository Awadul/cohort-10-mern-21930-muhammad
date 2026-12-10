import crypto from 'crypto';
import jwt, { SignOptions } from 'jsonwebtoken';
import { Types } from 'mongoose';
import User from '../models/User';
import RevokedToken from '../models/RevokedToken';
import RefreshToken from '../models/RefreshToken';
import AppError from '../utils/appError';
import logger from '../utils/logger';
import { AuthSuccessPayload, SerializedUser } from '../types';

const DEFAULT_ACCESS_TTL = '15m';
const DEFAULT_REFRESH_DAYS = 7;

export interface AccessTokenPayload {
  userId: string;
  email: string;
  jti?: string;
  exp?: number;
}

export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function getRefreshTokenTtlMs(): number {
  const configuredDays = Number(process.env.REFRESH_TOKEN_EXPIRES_DAYS);
  const days = Number.isFinite(configuredDays) && configuredDays > 0 ? configuredDays : DEFAULT_REFRESH_DAYS;
  return days * 24 * 60 * 60 * 1000;
}

export function generateToken(userId: Types.ObjectId | string, email: string): string {
  if (!process.env.JWT_SECRET) {
    throw new AppError('JWT_SECRET is not configured', 500);
  }
  const signOptions: SignOptions = {
    expiresIn: (process.env.JWT_EXPIRES_IN || DEFAULT_ACCESS_TTL) as SignOptions['expiresIn'],
  };
  return jwt.sign(
    { userId: String(userId), email, jti: crypto.randomUUID() },
    process.env.JWT_SECRET,
    signOptions
  );
}

export async function issueRefreshToken(
  userId: Types.ObjectId | string,
  familyId: string = crypto.randomUUID()
): Promise<{ refreshToken: string; expiresAt: Date }> {
  const refreshToken = crypto.randomBytes(48).toString('hex');
  const expiresAt = new Date(Date.now() + getRefreshTokenTtlMs());

  await RefreshToken.create({
    tokenHash: hashToken(refreshToken),
    userId,
    familyId,
    expiresAt,
  });

  return { refreshToken, expiresAt };
}

export async function isAccessTokenRevoked(token: string, jti?: string): Promise<boolean> {
  const tokenHash = hashToken(token);
  const query = jti ? { $or: [{ jti }, { tokenHash }] } : { tokenHash };
  const existing = await RevokedToken.exists(query);
  return Boolean(existing);
}

export async function revokeAccessToken(token: string): Promise<void> {
  if (!token || !process.env.JWT_SECRET) {
    return;
  }

  let payload: AccessTokenPayload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, { ignoreExpiration: true }) as AccessTokenPayload;
  } catch {
    return;
  }

  if (!payload.userId) {
    return;
  }

  const tokenHash = hashToken(token);
  const expiresAt =
    typeof payload.exp === 'number'
      ? new Date(payload.exp * 1000)
      : new Date(Date.now() + 24 * 60 * 60 * 1000);

  if (expiresAt <= new Date()) {
    return;
  }

  await RevokedToken.findOneAndUpdate(
    { tokenHash },
    {
      $setOnInsert: {
        jti: payload.jti,
        tokenHash,
        userId: payload.userId,
        expiresAt,
      },
    },
    { upsert: true, new: true }
  );
}

export async function refreshSession(
  rawRefreshToken: string
): Promise<AuthSuccessPayload & { refreshToken: string; refreshExpiresAt: Date }> {
  if (!rawRefreshToken || typeof rawRefreshToken !== 'string') {
    throw new AppError('Refresh token is required', 401);
  }

  const tokenHash = hashToken(rawRefreshToken);
  const existingToken = await RefreshToken.findOne({ tokenHash });
  if (!existingToken) {
    throw new AppError('Invalid refresh token', 401);
  }

  if (existingToken.revokedAt !== null) {
    await RefreshToken.updateMany(
      { familyId: existingToken.familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    logger.warn({ event: 'user:token_reuse_detected', userId: String(existingToken.userId), familyId: existingToken.familyId }, 'Refresh token reuse detected');
    throw new AppError('Refresh token reuse detected; session revoked', 401);
  }

  if (existingToken.expiresAt <= new Date()) {
    existingToken.revokedAt = new Date();
    await existingToken.save();
    throw new AppError('Refresh token expired', 401);
  }

  const user = await User.findById(existingToken.userId);
  if (!user) {
    await RefreshToken.updateMany(
      { familyId: existingToken.familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    throw new AppError('User no longer exists', 401);
  }

  const { refreshToken: nextRefreshToken, expiresAt: refreshExpiresAt } = await issueRefreshToken(
    user._id,
    existingToken.familyId
  );

  existingToken.revokedAt = new Date();
  existingToken.replacedByHash = hashToken(nextRefreshToken);
  await existingToken.save();

  const token = generateToken(user._id, user.email);
  logger.info({ event: 'user:token_refreshed', userId: String(user._id) }, 'Access token refreshed');
  return {
    token,
    user: user.toJSON() as unknown as SerializedUser,
    refreshToken: nextRefreshToken,
    refreshExpiresAt,
  };
}

export async function logoutSession(accessToken?: string, rawRefreshToken?: string): Promise<void> {
  let userId: string | undefined;
  if (accessToken) {
    await revokeAccessToken(accessToken);
    if (process.env.JWT_SECRET) {
      try {
        const decoded = jwt.verify(accessToken, process.env.JWT_SECRET, { ignoreExpiration: true }) as AccessTokenPayload;
        userId = decoded.userId;
      } catch {
        // Ignore unparseable token during logout logging
      }
    }
  }

  if (rawRefreshToken && typeof rawRefreshToken === 'string') {
    const existingToken = await RefreshToken.findOne({ tokenHash: hashToken(rawRefreshToken) });
    if (existingToken) {
      userId = userId || String(existingToken.userId);
      await RefreshToken.updateMany(
        { familyId: existingToken.familyId, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
    }
  }

  logger.info({ event: 'user:logout', ...(userId ? { userId } : {}) }, 'User logged out');
}

export async function registerUser(name: string, email: string, password: string): Promise<AuthSuccessPayload> {
  if (!name || typeof name !== 'string' || !name.trim()) {
    throw new AppError('Name is required', 400);
  }

  if (!email || typeof email !== 'string' || !email.trim()) {
    throw new AppError('Email is required', 400);
  }

  if (!password || typeof password !== 'string' || password.length < 8) {
    throw new AppError('Password must be at least 8 characters long', 400);
  }

  if (Buffer.byteLength(password, 'utf8') > 72) {
    throw new AppError('Password cannot exceed 72 bytes', 400);
  }

  const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
  if (existingUser) {
    throw new AppError('Email is already registered', 409);
  }

  const user = new User({
    name: name.trim(),
    email: email.toLowerCase().trim(),
    passwordHash: password,
  });

  const token = generateToken(user._id, user.email);
  await user.save();

  logger.info({ event: 'user:registered', userId: String(user._id) }, 'User registered');
  return { token, user: user.toJSON() as unknown as SerializedUser };
}

export async function loginUser(email: string, password: string): Promise<AuthSuccessPayload> {
  if (!email || typeof email !== 'string' || !password || typeof password !== 'string') {
    throw new AppError('Email and password are required', 400);
  }

  const normalizedEmail = email.toLowerCase().trim();
  if (!normalizedEmail) {
    throw new AppError('Email is required', 400);
  }

  if (Buffer.byteLength(password, 'utf8') > 72) {
    throw new AppError('Password cannot exceed 72 bytes', 400);
  }

  const user = await User.findOne({ email: normalizedEmail });
  if (!user) {
    logger.warn({ event: 'user:login_failed', reason: 'unknown_email' }, 'Failed login attempt');
    throw new AppError('Invalid email or password', 401);
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    logger.warn({ event: 'user:login_failed', userId: String(user._id), reason: 'invalid_password' }, 'Failed login attempt');
    throw new AppError('Invalid email or password', 401);
  }

  const token = generateToken(user._id, user.email);
  logger.info({ event: 'user:login', userId: String(user._id) }, 'User logged in');
  return { token, user: user.toJSON() as unknown as SerializedUser };
}
