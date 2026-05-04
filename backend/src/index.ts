import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import http from 'http';
import path from 'path';
import { Server } from 'socket.io';

import authRoutes    from './routes/auth';
import productRoutes from './routes/products';
import orderRoutes   from './routes/orders';
import uploadRoute   from './routes/upload';
import userRoutes    from './routes/users';
import { initSocket } from './socket/handlers';

const app  = express();
const httpServer = http.createServer(app);

const io = new Server(httpServer, {
  cors: { origin: process.env.CLIENT_URL ?? 'http://localhost:5173', credentials: true },
});

initSocket(io);

app.use(cors({ origin: process.env.CLIENT_URL ?? 'http://localhost:5173', credentials: true }));
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

app.use('/api/auth',     authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders',   orderRoutes);
app.use('/api/upload',   uploadRoute);
app.use('/api/users',    userRoutes);

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

const PORT = Number(process.env.PORT ?? 3001);
httpServer.listen(PORT, () => console.log(`RestaurantFlow API running on :${PORT}`));
