import { Permission } from '@prisma/client';

export interface JwtPayload {
  userId: string;
  permissions: Permission[];
  name: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}
