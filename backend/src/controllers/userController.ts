import { Request, Response, NextFunction } from 'express';
import {
  getUserById,
  updateUserProfile,
  changeUserPassword,
  deleteUserAccount,
} from '../services/userService';
import { revokeAccessToken } from '../services/authService';
import { REFRESH_COOKIE_NAME } from './authController';
import AppError from '../utils/appError';

export async function handleGetCurrentUser(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await getUserById(req.userId as string);
    res.status(200).json({
      success: true,
      data: user,
    });
  } catch (err) {
    next(err);
  }
}

export async function handleUpdateCurrentUser(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.body || typeof req.body !== 'object') {
      throw new AppError('Request body is required', 400);
    }
    const { name, email } = req.body;
    const user = await updateUserProfile(req.userId as string, { name, email });
    res.status(200).json({
      success: true,
      data: user,
    });
  } catch (err) {
    next(err);
  }
}

export async function handleChangePassword(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.body || typeof req.body !== 'object') {
      throw new AppError('Request body is required', 400);
    }
    const { currentPassword, newPassword } = req.body;
    await changeUserPassword(req.userId as string, currentPassword, newPassword);
    res.status(200).json({
      success: true,
      data: { passwordChanged: true },
    });
  } catch (err) {
    next(err);
  }
}

export async function handleDeleteCurrentUser(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const password = req.body && typeof req.body === 'object' ? req.body.password : undefined;
    if (!password || typeof password !== 'string') {
      throw new AppError('Password is required to delete account', 400);
    }

    const result = await deleteUserAccount(req.userId as string, password);
    const authorizationHeader = req.headers.authorization;
    if (authorizationHeader && authorizationHeader.startsWith('Bearer ')) {
      await revokeAccessToken(authorizationHeader.split(' ')[1]);
    }
    res.clearCookie(REFRESH_COOKIE_NAME, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/api/auth',
    });

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}
