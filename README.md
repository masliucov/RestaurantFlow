# RestaurantFlow

Fullstack restaurant management system with real-time communication via Socket.io.

## Stack

| Layer     | Technology                            |
| --------- | ------------------------------------- |
| Frontend  | React 18 + TypeScript + Tailwind CSS  |
| Backend   | Node.js + Express + TypeScript        |
| Database  | PostgreSQL + Prisma ORM               |
| Real-time | Socket.io (proxied through Vite dev)  |
| Auth      | JWT + bcrypt, permission-based access, sessionStorage per tab |

---

## Modules

| Route           | Access                  | Description                                                               |
| --------------- | ----------------------- | ------------------------------------------------------------------------- |
| `/dining-room`  | DINING_ROOM, MANAGEMENT | Table order registration, real-time status sticky notes and order history |
| `/kitchen`      | KITCHEN, MANAGEMENT     | Real-time kanban: Pending → In Preparation → Ready                        |
| `/management`   | MANAGEMENT              | Product management, staff management and access control                   |

---

## Setup

### Prerequisites
- Node.js 18+
- Docker (for PostgreSQL)

### 1. Database

```bash
docker-compose up -d
```

### 2. Backend

```bash
cd backend
cp .env.example .env        # edit JWT_SECRET and DATABASE_URL if needed
npm install
npx prisma migrate dev --name init
npm run prisma:seed         # creates demo users + sample products
npm run dev                 # port 3001
```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev                 # port 5173
```

Open `http://localhost:5173`. Vite proxies `/api`, `/socket.io` and `/uploads` to the backend — no need to access port 3001 directly.

### Available scripts

**Backend** (`cd backend`):

| Script                   | Description                              |
| ------------------------ | ---------------------------------------- |
| `npm run dev`            | Start in development mode (hot-reload)   |
| `npm run build`          | Compile TypeScript to `dist/`            |
| `npm start`              | Run the compiled build (`dist/index.js`) |
| `npm run prisma:migrate` | Create/apply migrations                  |
| `npm run prisma:seed`    | Seed the database with demo data         |
| `npm run prisma:studio`  | Open Prisma Studio (database GUI)        |

**Frontend** (`cd frontend`):

| Script            | Description                           |
| ----------------- | ------------------------------------- |
| `npm run dev`     | Start in development mode (HMR)       |
| `npm run build`   | Build and optimise for production     |
| `npm run preview` | Preview the production build locally  |

---

## Demo accounts

| Email            | Password | Name          | Permissions                        | Access           |
| ---------------- | -------- | ------------- | ---------------------------------- | ---------------- |
| staff@demo.com   | demo123  | Alice Turner  | DINING_ROOM                        | Dining room only |
| kitchen@demo.com | demo123  | Tom Baker     | KITCHEN                            | Kitchen only     |
| manager@demo.com | demo123  | James Bennett | DINING_ROOM + KITCHEN + MANAGEMENT | Full access      |

> The login page has quick-fill buttons for each demo account.
>
> The manager account (`manager@demo.com`) can create additional staff accounts with any combination of permissions from the **Management → Staff** tab.
>
> Each browser tab holds its own independent session (stored in `sessionStorage`). To simulate multiple roles simultaneously, open each tab, navigate to the app, and log in separately — refreshing one tab will not affect another.

---

## Permission system

Each user has an explicit set of permissions assigned by the manager. Permissions are independent and combinable — a user can have any subset of the three.

| Permission    | Page accessed  | Can do                                                |
| ------------- | -------------- | ----------------------------------------------------- |
| `DINING_ROOM` | `/dining-room` | Browse menu, build cart, place orders                 |
| `KITCHEN`     | `/kitchen`     | View and advance order status in the kanban           |
| `MANAGEMENT`  | `/management`  | Manage products, upload photos, manage staff accounts |

The Navbar only shows pages the logged-in user has permission to access.

---

## Features by module

### Dining Room (`/dining-room`)
- Product menu grouped by category with photo and price
- Side cart: table selection (±), quantities, per-order notes
- **Sticky notes** in real time below the header — colour by status (yellow = pending, blue = in preparation, green = ready); alternating tilt, elapsed time
- **Order history** panel showing delivered orders with items, totals and delivery time
- Instant update via socket when the kitchen advances an order or management changes a product — no refresh needed

### Kitchen (`/kitchen`)
- Kanban with 3 columns: Pending / In Preparation / Ready
- Per-order timer (time since creation, updates every second)
- Status advance button with **optimistic update** — UI updates immediately, auto-reverts on error
- Toast notification on new order received
- Live socket connection indicator in the Navbar

### Management (`/management`)

**Products tab**
- Product table with photo thumbnail, category filter and inline availability toggle
- Create/edit modal: photo upload by file (PNG/JPG up to 3 MB) or external URL with live preview
- Cannot delete a product that is referenced by existing orders (returns a clear error)
- All changes propagate in real time to the Dining Room via socket

**Staff tab**
- List of all accounts with name, email and permission badges
- Create accounts with any combination of DINING_ROOM / KITCHEN / MANAGEMENT permissions
- Edit name, email, password (leave blank to keep current) and permissions
- Cannot delete your own account

---

## Data model

```
User
  id           cuid
  name         String
  email        String    unique
  password     String    bcrypt hash
  permissions  Permission[]   DINING_ROOM | KITCHEN | MANAGEMENT

Product
  id           cuid
  name         String
  category     Category  STARTER | MAIN_COURSE | DESSERT | DRINK | OTHER
  price        Float
  available    Boolean   controls visibility in the Dining Room
  imageUrl     String?   local path (/uploads/…) or external URL

Order
  id           cuid
  tableNumber  Int
  status       OrderStatus   PENDING | IN_PREPARATION | READY | DELIVERED
  notes        String?
  createdBy    User

OrderItem
  quantity     Int
  notes        String?
  product      Product   (deletion blocked if referenced by an order)
  order        Order     (cascade delete when order is deleted)
```

---

## Project structure

```
RestaurantFlow/
├── docker-compose.yml
├── backend/
│   ├── .env.example
│   ├── prisma/
│   │   ├── schema.prisma            # models and enums
│   │   └── seed.ts                  # demo data (3 users + 22 products)
│   ├── uploads/                     # product images (gitignored)
│   └── src/
│       ├── lib/
│       │   └── prisma.ts            # shared PrismaClient singleton
│       ├── controllers/
│       │   ├── authController.ts    # login + /me
│       │   ├── orderController.ts   # order CRUD + socket emit
│       │   ├── productController.ts # product CRUD + socket emit
│       │   └── userController.ts    # staff CRUD
│       ├── middleware/
│       │   └── auth.ts              # authenticate (JWT) + authorize (permissions)
│       ├── routes/
│       │   ├── auth.ts
│       │   ├── orders.ts
│       │   ├── products.ts
│       │   ├── users.ts             # staff management (MANAGEMENT only)
│       │   └── upload.ts            # POST /api/upload — multer, MANAGEMENT only
│       ├── socket/
│       │   └── handlers.ts          # initSocket + getIO; JWT auth on handshake
│       ├── types.ts                 # JwtPayload + Express.Request extension
│       └── index.ts                 # bootstrap: Express + Socket.io + routes
└── frontend/
    └── src/
        ├── components/
        │   ├── Navbar.tsx           # permission-filtered links + socket indicator
        │   ├── ProtectedRoute.tsx   # route guard — checks single permission
        │   └── StatusBadge.tsx      # colour-coded badge by OrderStatus
        ├── context/
        │   └── AuthContext.tsx      # user, socket, connected — full lifecycle
        ├── hooks/
        │   └── useSocket.ts         # useSocketEvent — re-registers when socket changes
        ├── lib/
        │   ├── api.ts               # axios with JWT interceptor + 401 redirect
        │   └── socket.ts            # createSocket(token)
        ├── pages/
        │   ├── Login.tsx            # form + demo account shortcuts
        │   ├── DiningRoom.tsx       # menu + cart + sticky notes + history
        │   ├── Kitchen.tsx          # kanban + optimistic updates + timer
        │   └── Management.tsx       # products tab + staff tab
        └── types/
            └── index.ts             # shared types (User, Product, Order, Permission…)
```

---

## API

| Method | Route                    | Min. permission | Description                                        |
| ------ | ------------------------ | --------------- | -------------------------------------------------- |
| POST   | `/api/auth/login`        | —               | Authenticate and return JWT (8h)                   |
| GET    | `/api/auth/me`           | JWT             | Return authenticated user with permissions         |
| GET    | `/api/products`          | JWT             | List all products                                  |
| POST   | `/api/products`          | MANAGEMENT      | Create product                                     |
| PATCH  | `/api/products/:id`      | MANAGEMENT      | Partially update product                           |
| DELETE | `/api/products/:id`      | MANAGEMENT      | Delete product (blocked if referenced by orders)   |
| GET    | `/api/orders`            | JWT             | List orders (filterable by `?status=`)             |
| GET    | `/api/orders/:id`        | JWT             | Get single order                                   |
| POST   | `/api/orders`            | DINING_ROOM     | Create order with items                            |
| PATCH  | `/api/orders/:id/status` | KITCHEN         | Update order status                                |
| DELETE | `/api/orders/:id`        | MANAGEMENT      | Delete order                                       |
| GET    | `/api/users`             | MANAGEMENT      | List staff accounts                                |
| POST   | `/api/users`             | MANAGEMENT      | Create staff account                               |
| PATCH  | `/api/users/:id`         | MANAGEMENT      | Update staff account                               |
| DELETE | `/api/users/:id`         | MANAGEMENT      | Delete staff account (cannot delete own account)   |
| POST   | `/api/upload`            | MANAGEMENT      | Upload product image; returns `{ url }`            |
| GET    | `/uploads/:filename`     | —               | Serve static image                                 |

---

## Socket.io events

The socket connection is authenticated via JWT on the handshake. All events are broadcast to every connected client.

| Event             | Emitted when                                | Payload            |
| ----------------- | ------------------------------------------- | ------------------ |
| `order:new`       | New order created                           | Full `Order`       |
| `order:updated`   | Order status changed                        | Full `Order`       |
| `order:deleted`   | Order deleted                               | `{ id: string }`   |
| `product:created` | Product created in Management               | Full `Product`     |
| `product:updated` | Product edited or availability toggled      | Full `Product`     |
| `product:deleted` | Product deleted                             | `{ id: string }`   |

---

## Order flow

```
[Dining Room] adds items to cart → selects table → "Send to Kitchen"
    → POST /api/orders
    → DB saves order with status PENDING
    → socket emit "order:new"
        → [Dining Room] yellow sticky note appears (no refresh)
        → [Kitchen]     card appears in "Pending" column (no refresh)

[Kitchen] clicks "Start Preparation"
    → optimistic update immediately (card moves to "In Preparation")
    → PATCH /api/orders/:id/status { status: "IN_PREPARATION" }
    → socket emit "order:updated"
        → [Dining Room] sticky note turns blue

[Kitchen] clicks "Mark Ready"
    → socket emit "order:updated"
        → [Dining Room] sticky note turns green

[Kitchen] clicks "Deliver"
    → card disappears from kanban
    → socket emit "order:updated" { status: "DELIVERED" }
        → [Dining Room] sticky note disappears; order moves to History

[Management] adds/edits a product (with or without photo)
    → POST or PATCH /api/products
    → socket emit "product:created" or "product:updated"
        → [Dining Room] menu updates instantly (no refresh)
```

---

## Environment variables

`backend/.env` (copy from `.env.example`):

```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/restaurantflow"
JWT_SECRET="change-this-to-a-random-string-in-production"
PORT=3001
NODE_ENV=development
```

In production also set `CLIENT_URL` with the frontend origin (used for CORS and Socket.io):

```env
CLIENT_URL="https://your-domain.com"
```

---

## Production

```bash
# Backend
cd backend
npm run build
NODE_ENV=production node dist/index.js

# Frontend
cd frontend
npm run build
# serve the dist/ folder with nginx, Vercel, etc.
```

> Images in `backend/uploads/` must be persisted (Docker volume or S3-compatible storage in production).

---

## Troubleshooting

| Symptom                                        | Likely cause                              | Fix                                               |
| ---------------------------------------------- | ----------------------------------------- | ------------------------------------------------- |
| `Cannot find module 'dotenv/config'`           | `dotenv` not installed                    | `npm install dotenv`                              |
| `connect ECONNREFUSED 5432`                    | PostgreSQL not running                    | `docker-compose up -d`                            |
| `[Socket] error: Invalid token`                | JWT invalid or expired                    | Log out and log in again                          |
| Navbar shows "offline"                         | Backend not running or socket proxy error | Check the backend is running on port 3001         |
| Images not showing                             | Migration not applied                     | `npx prisma migrate dev` + restart backend        |
| `P2021: Table does not exist`                  | Pending migration                         | `npx prisma migrate dev --name init`              |
| Upload fails with 400                          | File > 3 MB or not an image               | Use a PNG/JPG file smaller than 3 MB              |
| "Product cannot be deleted" error              | Product referenced by existing orders     | Expected — orders preserve product history        |
| Staff account has no pages visible after login | No permissions assigned                   | Edit the account in Management → Staff tab        |
| Logged out after opening a new tab             | `sessionStorage` is per-tab by design     | Log in again in the new tab                       |
