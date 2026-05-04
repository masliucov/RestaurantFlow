import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { Permission } from '@prisma/client';
import { JwtPayload } from '../types';

export function authenticate(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ message: 'Token not provided' });
    return;
  }
  try {
    const token = header.slice(7);
    const payload = jwt.verify(token, process.env.JWT_SECRET!) as JwtPayload;
    req.user = payload;
    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired token' });
  }
}

export function authorize(...perms: Permission[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user || !perms.some(p => req.user!.permissions.includes(p))) {
      res.status(403).json({ message: 'Access denied' });
      return;
    }
    next();
  };
}
