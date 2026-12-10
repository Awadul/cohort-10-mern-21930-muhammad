import User from '../models/User';
import Note from '../models/Note';
import RefreshToken from '../models/RefreshToken';
import RevokedToken from '../models/RevokedToken';
import AppError from '../utils/appError';
import logger from '../utils/logger';
import { deleteUserActivity } from './activityService';
import { SerializedUser } from '../types';

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

export async function getUserById(userId: string): Promise<SerializedUser> {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User not found', 404);
  }
  return user.toJSON() as unknown as SerializedUser;
}

export async function updateUserProfile(
  userId: string,
  updates: { name?: string; email?: string }
): Promise<SerializedUser> {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  const hasName = updates.name !== undefined;
  const hasEmail = updates.email !== undefined;
  if (!hasName && !hasEmail) {
    throw new AppError('At least one profile field (name or email) is required', 400);
  }

  if (hasName) {
    if (typeof updates.name !== 'string' || !updates.name.trim()) {
      throw new AppError('Name is required', 400);
    }
    if (updates.name.trim().length > 100) {
      throw new AppError('Name cannot exceed 100 characters', 400);
    }
    user.name = updates.name.trim();
  }

  if (hasEmail) {
    if (typeof updates.email !== 'string' || !updates.email.trim()) {
      throw new AppError('Email is required', 400);
    }
    const normalizedEmail = updates.email.toLowerCase().trim();
    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      throw new AppError('Email format is invalid', 400);
    }
    const duplicate = await User.findOne({ email: normalizedEmail, _id: { $ne: userId } });
    if (duplicate) {
      throw new AppError('Email is already registered', 409);
    }
    user.email = normalizedEmail;
  }

  await user.save();
  logger.info({ event: 'user:profile_updated', userId }, 'User profile updated');
  return user.toJSON() as unknown as SerializedUser;
}

export async function changeUserPassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  if (!currentPassword || typeof currentPassword !== 'string') {
    throw new AppError('Current password is required', 400);
  }
  if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 8) {
    throw new AppError('New password must be at least 8 characters long', 400);
  }
  if (Buffer.byteLength(newPassword, 'utf8') > 72) {
    throw new AppError('New password cannot exceed 72 bytes', 400);
  }

  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  const isValid = await user.comparePassword(currentPassword);
  if (!isValid) {
    throw new AppError('Current password is incorrect', 401);
  }

  user.passwordHash = newPassword;
  await user.save();

  await RefreshToken.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );

  logger.info({ event: 'user:password_changed', userId }, 'User password changed');
}

export async function deleteUserAccount(
  userId: string,
  currentPassword?: string
): Promise<{ id: string }> {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  if (currentPassword !== undefined) {
    if (!currentPassword || typeof currentPassword !== 'string') {
      throw new AppError('Password is required to delete account', 400);
    }
    const isValid = await user.comparePassword(currentPassword);
    if (!isValid) {
      throw new AppError('Current password is incorrect', 401);
    }
  }

  await User.findByIdAndDelete(userId);
  await Promise.all([
    Note.deleteMany({ userId }),
    deleteUserActivity(userId),
    RefreshToken.deleteMany({ userId }),
    RevokedToken.deleteMany({ userId }),
  ]);

  logger.info({ event: 'user:account_deleted', userId }, 'User account deleted');
  return { id: userId };
}
