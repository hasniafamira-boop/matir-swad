import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';
import { readDb } from '../db/repository.ts';
import type { UserRecord, UserRole } from '../types.ts';

const RUNTIME_JWT_SECRET = process.env.JWT_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

export interface AuthTokenPayload {
  sub: string;
  role: UserRole;
  email: string;
}

export interface AuthenticatedRequest extends Request {
  authUser?: UserRecord;
}

export function signAuthToken(user: UserRecord): string {
  const payload: AuthTokenPayload = {
    sub: user.id,
    role: user.role,
    email: user.email,
  };
  return jwt.sign(payload, RUNTIME_JWT_SECRET, { expiresIn: '7d' });
}

export function verifyAuthToken(token: string): AuthTokenPayload {
  return jwt.verify(token, RUNTIME_JWT_SECRET) as AuthTokenPayload;
}

export function toSafeUser(user: UserRecord) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    isBlocked: user.isBlocked,
    loyaltyPoints: user.loyaltyPoints,
    referralCode: user.referralCode,
    addresses: user.addresses || [],
    passwordLastUpdatedAt: user.passwordLastUpdatedAt || user.createdAt,
    createdAt: user.createdAt,
  };
}

export async function authenticate(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: 'Invalid authentication token' });
  }
  try {
    const decoded = verifyAuthToken(token);
    const db = await readDb();
    const user = db.users.find((u) => u.id === decoded.sub);
    if (!user) {
      return res.status(401).json({ error: 'Account no longer exists' });
    }
    if (user.isBlocked) {
      return res.status(403).json({ error: 'This account has been suspended. Please contact support.' });
    }
    req.authUser = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Session expired or invalid token' });
  }
}

export async function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    try {
      const decoded = verifyAuthToken(token);
      const db = await readDb();
      const user = db.users.find((u) => u.id === decoded.sub && !u.isBlocked);
      if (user) {
        req.authUser = user;
      }
    } catch {
      // Proceed as guest
    }
  }
  next();
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.authUser || req.authUser.role !== 'admin') {
    return res.status(403).json({ error: 'Administrator access required' });
  }
  next();
}
