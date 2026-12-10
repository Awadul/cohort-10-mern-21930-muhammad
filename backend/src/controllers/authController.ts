import { Request, Response, NextFunction, CookieOptions } from 'express';
import {
  registerUser,
  loginUser,
  issueRefreshToken,
  refreshSession,
  logoutSession,
} from '../services/authService';
import AppError from '../utils/appError';

export const REFRESH_COOKIE_NAME = 'pinnate_refresh_token';

function getRefreshCookieOptions(expiresAt?: Date): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/api/auth',
    ...(expiresAt ? { expires: expiresAt } : {}),
  };
}

function extractBearerToken(req: Request): string | undefined {
  const authorizationHeader = req.headers.authorization;
  if (!authorizationHeader || !authorizationHeader.startsWith('Bearer ')) {
    return undefined;
  }
  return authorizationHeader.split(' ')[1];
}

function extractRefreshToken(req: Request): string | undefined {
  const cookieToken = req.cookies?.[REFRESH_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.trim()) {
    return cookieToken;
  }
  const bodyToken = req.body && typeof req.body === 'object' ? req.body.refreshToken : undefined;
  if (typeof bodyToken === 'string' && bodyToken.trim()) {
    return bodyToken;
  }
  return undefined;
}

export async function handleRegister(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.body || typeof req.body !== 'object') {
      throw new AppError('Request body is required', 400);
    }
    const { name, email, password } = req.body;
    const authResult = await registerUser(name, email, password);
    const { refreshToken, expiresAt } = await issueRefreshToken(authResult.user.id);

    res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions(expiresAt));
    res.status(201).json({
      success: true,
      data: authResult,
    });
  } catch (err) {
    next(err);
  }
}

export async function handleLogin(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.body || typeof req.body !== 'object') {
      throw new AppError('Request body is required', 400);
    }
    const { email, password } = req.body;
    const authResult = await loginUser(email, password);
    const { refreshToken, expiresAt } = await issueRefreshToken(authResult.user.id);

    res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions(expiresAt));
    res.status(200).json({
      success: true,
      data: authResult,
    });
  } catch (err) {
    next(err);
  }
}

export async function handleRefresh(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const incomingRefreshToken = extractRefreshToken(req);
    if (!incomingRefreshToken) {
      res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieOptions());
      throw new AppError('Refresh token is required', 401);
    }

    const rotated = await refreshSession(incomingRefreshToken);
    res.cookie(REFRESH_COOKIE_NAME, rotated.refreshToken, getRefreshCookieOptions(rotated.refreshExpiresAt));
    res.status(200).json({
      success: true,
      data: {
        token: rotated.token,
        user: rotated.user,
      },
    });
  } catch (err) {
    if (err instanceof AppError && err.status === 401) {
      res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieOptions());
    }
    next(err);
  }
}

export async function handleLogout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const accessToken = extractBearerToken(req);
    const refreshToken = extractRefreshToken(req);
    await logoutSession(accessToken, refreshToken);

    res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieOptions());
    res.status(200).json({
      success: true,
      data: { loggedOut: true },
    });
  } catch (err) {
    next(err);
  }
}
