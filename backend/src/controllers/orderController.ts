import { Request, Response } from 'express';
import { OrderStatus } from '@prisma/client';
import { z } from 'zod';
import { getIO } from '../socket/handlers';
import prisma from '../lib/prisma';

const orderItemSchema = z.object({
  productId: z.string(),
  quantity: z.number().int().positive(),
  notes: z.string().optional(),
});

const createOrderSchema = z.object({
  tableNumber: z.number().int().positive(),
  notes: z.string().optional(),
  items: z.array(orderItemSchema).min(1),
});

const orderInclude = {
  items: { include: { product: true } },
  createdBy: { select: { id: true, name: true } },
};

export async function listOrders(req: Request, res: Response): Promise<void> {
  const { status } = req.query;
  if (status && !Object.values(OrderStatus).includes(status as OrderStatus)) {
    res.status(400).json({ message: 'Invalid status' });
    return;
  }
  const orders = await prisma.order.findMany({
    where: status ? { status: status as OrderStatus } : undefined,
    include: orderInclude,
    orderBy: { createdAt: 'desc' },
  });
  res.json(orders);
}

export async function getOrder(req: Request, res: Response): Promise<void> {
  const order = await prisma.order.findUnique({ where: { id: req.params.id }, include: orderInclude });
  if (!order) { res.status(404).json({ message: 'Order not found' }); return; }
  res.json(order);
}

export async function createOrder(req: Request, res: Response): Promise<void> {
  const parse = createOrderSchema.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ message: 'Invalid data', errors: parse.error.issues }); return; }

  const { tableNumber, notes, items } = parse.data;
  const order = await prisma.order.create({
    data: {
      tableNumber, notes,
      userId: req.user!.userId,
      items: { create: items.map(i => ({ productId: i.productId, quantity: i.quantity, notes: i.notes })) },
    },
    include: orderInclude,
  });

  const io = getIO();
  console.log(`[Socket] emit order:new → ${io.sockets.sockets.size} client(s) connected`);
  io.emit('order:new', order);
  res.status(201).json(order);
}

export async function updateOrderStatus(req: Request, res: Response): Promise<void> {
  const { status } = req.body as { status: OrderStatus };
  if (!Object.values(OrderStatus).includes(status)) {
    res.status(400).json({ message: 'Invalid status' });
    return;
  }
  try {
    const order = await prisma.order.update({
      where: { id: req.params.id },
      data: { status },
      include: orderInclude,
    });
    const io = getIO();
    console.log(`[Socket] emit order:updated → ${io.sockets.sockets.size} client(s) connected`);
    io.emit('order:updated', order);
    res.json(order);
  } catch {
    res.status(404).json({ message: 'Order not found' });
  }
}

export async function deleteOrder(req: Request, res: Response): Promise<void> {
  try {
    await prisma.order.delete({ where: { id: req.params.id } });
    getIO().emit('order:deleted', { id: req.params.id });
    res.status(204).send();
  } catch {
    res.status(404).json({ message: 'Order not found' });
  }
}
