import { Request, Response } from 'express';
import { Permission } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import prisma from '../lib/prisma';

const createSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(6),
  permissions: z.array(z.nativeEnum(Permission)).min(1),
});

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  email: z.string().email().optional(),
  password: z.string().min(6).optional(),
  permissions: z.array(z.nativeEnum(Permission)).min(1).optional(),
});

export async function listUsers(req: Request, res: Response): Promise<void> {
  const users = await prisma.user.findMany({
    select: { id: true, name: true, email: true, permissions: true, createdAt: true },
    orderBy: { name: 'asc' },
  });
  res.json(users);
}

export async function createUser(req: Request, res: Response): Promise<void> {
  const parse = createSchema.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ message: 'Invalid data', errors: parse.error.issues }); return; }

  const { name, email, password, permissions } = parse.data;
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) { res.status(409).json({ message: 'Email already registered' }); return; }

  const user = await prisma.user.create({
    data: { name, email, password: await bcrypt.hash(password, 10), permissions },
    select: { id: true, name: true, email: true, permissions: true, createdAt: true },
  });
  res.status(201).json(user);
}

export async function updateUser(req: Request, res: Response): Promise<void> {
  const parse = updateSchema.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ message: 'Invalid data', errors: parse.error.issues }); return; }

  const { password, ...rest } = parse.data;
  const data: Record<string, unknown> = { ...rest };
  if (password) data.password = await bcrypt.hash(password, 10);

  try {
    const user = await prisma.user.update({
      where: { id: req.params.id },
      data,
      select: { id: true, name: true, email: true, permissions: true, createdAt: true },
    });
    res.json(user);
  } catch {
    res.status(404).json({ message: 'User not found' });
  }
}

export async function deleteUser(req: Request, res: Response): Promise<void> {
  if (req.params.id === req.user!.userId) {
    res.status(400).json({ message: 'You cannot delete your own account' });
    return;
  }
  try {
    await prisma.user.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch {
    res.status(404).json({ message: 'User not found' });
  }
}
