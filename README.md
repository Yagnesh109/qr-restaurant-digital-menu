# QR Digital Menu Platform

A multi-tenant SaaS QR Digital Menu Platform built with **Next.js 15**, **React 19**, **TypeScript**, and **Tailwind CSS**.

## Prerequisites

- **Node.js** (v20+ / v22 recommended) and **npm**
- **Docker & Docker Compose** (optional, for running PostgreSQL, Redis, or the full containerized stack)

---

## 1. Installation

1. **Clone the repository**
   ```bash
   git clone <your-repository-url>
   cd QR-Digital-Menu-Platform
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
   On Windows PowerShell:
   ```powershell
   Copy-Item .env.example .env
   ```

   Default `.env.example` values:
   ```env
   APP_BASE_URL=http://localhost:3000
   JWT_SECRET=dev-qr-menu-platform-secret-key-at-least-32-chars
   DATABASE_PATH=./data/qrmenu.db
   UPLOAD_DIR=./public/uploads

   # Optional: Cloudinary media storage (uses local UPLOAD_DIR when omitted)
   CLOUDINARY_CLOUD_NAME=
   CLOUDINARY_API_KEY=
   CLOUDINARY_API_SECRET=
   CLOUDINARY_FOLDER=qr-digital-menu
   ```

---

## 2. Database Setup

The platform supports **SQLite** (default for local development) as well as **PostgreSQL / Supabase** (for production or containerized setups). If `DATABASE_URL` is set in `.env`, the app connects to PostgreSQL; otherwise, it falls back to SQLite at `DATABASE_PATH`.

### Option A: SQLite (Default Local Setup)

No external database server is required.

1. Ensure `DATABASE_URL` is **not** set in `.env`, and `DATABASE_PATH=./data/qrmenu.db` is configured.
2. Seed the database:
   ```bash
   npm run db:seed
   ```
   This creates `./data/qrmenu.db` (if not already present) and populates initial seed data.

### Option B: PostgreSQL & Redis via Docker Compose

1. Start PostgreSQL and Redis in the background:
   ```bash
   docker compose up -d postgres redis
   ```
   On first startup, Docker automatically runs `db/migrations/001_initial_postgres.sql` to initialize the schema.

2. Add the PostgreSQL (and optional Redis) connection strings to your `.env`:
   ```env
   DATABASE_URL=postgresql://qrmenu:qrmenu_dev_password@localhost:5432/qrmenu
   REDIS_URL=redis://localhost:6379
   ```

3. Seed the PostgreSQL database:
   ```bash
   npm run db:seed
   ```

### Option C: Managed PostgreSQL / Supabase

1. Create a new PostgreSQL database (e.g., on Supabase or any managed Postgres provider).
2. Run the initial migration script `db/migrations/001_initial_postgres.sql` against your database (via the Supabase SQL Editor or `psql`):
   ```bash
   psql "$DATABASE_URL" -f db/migrations/001_initial_postgres.sql
   ```
3. Set `DATABASE_URL` in `.env` to your connection string.
4. Seed the database:
   ```bash
   npm run db:seed
   ```

---

## 3. Optional: Cloudinary Media Storage

By default, uploaded images are stored locally in `UPLOAD_DIR` (`./public/uploads`). To use Cloudinary instead:

1. Fill in your Cloudinary credentials in `.env`:
   ```env
   CLOUDINARY_CLOUD_NAME=your_cloud_name
   CLOUDINARY_API_KEY=your_api_key
   CLOUDINARY_API_SECRET=your_api_secret
   CLOUDINARY_FOLDER=qr-digital-menu
   ```
2. (Optional) Migrate existing local uploads to Cloudinary:
   ```bash
   npm run uploads:cloudinary
   ```

---

## 4. Running the Application

### Development Mode
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### Production Mode
```bash
npm run build
npm run start
```

### Full Docker Stack (App + Postgres + Redis)
```bash
docker compose up --build
```

---

## 5. Useful Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Next.js development server |
| `npm run build` | Build the application for production |
| `npm run start` | Start the production server |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run test` | Run tests with Vitest |
| `npm run db:seed` | Seed the configured database (SQLite or Postgres) |
| `npm run uploads:cloudinary` | Migrate local uploads to Cloudinary |
