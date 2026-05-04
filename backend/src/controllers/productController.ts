import { Request, Response } from 'express';
import { Category } from '@prisma/client';
import { z } from 'zod';
import { getIO } from '../socket/handlers';
import prisma from '../lib/prisma';

const productSchema = z.object({
  name: z.string().min(1),
  category: z.nativeEnum(Category),
  price: z.number().positive(),
  available: z.boolean().optional().default(true),
  imageUrl: z.string().nullable().optional(),
});

export async function listProducts(req: Request, res: Response): Promise<void> {
  const products = await prisma.product.findMany({ orderBy: [{ category: 'asc' }, { name: 'asc' }] });
  res.json(products);
}

export async function createProduct(req: Request, res: Response): Promise<void> {
  const parse = productSchema.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ message: 'Invalid data', errors: parse.error.issues }); return; }
  const product = await prisma.product.create({ data: parse.data });
  getIO().emit('product:created', product);
  res.status(201).json(product);
}

export async function updateProduct(req: Request, res: Response): Promise<void> {
  const parse = productSchema.partial().safeParse(req.body);
  if (!parse.success) { res.status(400).json({ message: 'Invalid data', errors: parse.error.issues }); return; }
  try {
    const product = await prisma.product.update({ where: { id: req.params.id }, data: parse.data });
    getIO().emit('product:updated', product);
    res.json(product);
  } catch {
    res.status(404).json({ message: 'Product not found' });
  }
}

export async function deleteProduct(req: Request, res: Response): Promise<void> {
  try {
    await prisma.product.delete({ where: { id: req.params.id } });
    getIO().emit('product:deleted', { id: req.params.id });
    res.status(204).send();
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    // P2003/P2014 = foreign-key constraint; P2025 = record not found
    if (code === 'P2003' || code === 'P2014') {
      res.status(409).json({ message: 'Product cannot be deleted because it is referenced by existing orders' });
    } else if (code === 'P2025') {
      res.status(404).json({ message: 'Product not found' });
    } else {
      res.status(500).json({ message: 'Error deleting product' });
    }
  }
}
