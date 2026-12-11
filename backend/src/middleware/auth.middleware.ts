import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { ForbiddenError, UnauthorizedError } from '../utils/errors';
import type { UserRole } from '../types/auth';

export interface TokenPayload {
  sub: string;
  email: string;
  role: UserRole;
}

export interface UserLookup {
  findById(id: string): { id: string; name: string; email: string; role: UserRole } | undefined;
}

export function createAuthenticateMiddleware(jwtSecret: string, users: UserLookup) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next(new UnauthorizedError('Missing or invalid Authorization header'));
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      next(new UnauthorizedError('Authentication token is required'));
      return;
    }

    try {
      const decoded = jwt.verify(token, jwtSecret) as jwt.JwtPayload;
      const userId = decoded.sub;
      if (typeof userId !== 'string' || !userId) {
        next(new UnauthorizedError('Invalid token payload'));
        return;
      }

      const user = users.findById(userId);
      if (!user) {
        next(new UnauthorizedError('User associated with token no longer exists'));
        return;
      }

      req.user = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      };
      next();
    } catch {
      next(new UnauthorizedError('Invalid or expired authentication token'));
    }
  };
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    next(new UnauthorizedError('Authentication required'));
    return;
  }

  if (req.user.role !== 'ADMIN') {
    next(new ForbiddenError('Admin privileges are required for this action'));
    return;
  }

  next();
}
