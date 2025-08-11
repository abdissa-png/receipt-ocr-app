# Receipt OCR Application

A full-stack application for uploading, processing, and managing receipts with AI-powered OCR. The frontend is built with Next.js, and the backend is a NestJS GraphQL API. Processing is asynchronous and real-time via WebSocket subscriptions.

- Frontend: [receipt_ocr_frontend](receipt_ocr_frontend)
- Backend: [receipt_ocr_backend](receipt_ocr_backend)

## Contents
- Overview
- Architecture
- Tech Stack
- Quick Start (Docker)
- Local Development
- Environment Variables
- Testing
- Project Structure
- GraphQL Endpoints
- How to Extend
- Troubleshooting
- License

## Overview
- Upload a receipt image and start an OCR job.
- Get live updates when processing completes.
- View, filter, sort, and manage receipts.
- Authentication with JWT and protected routes.

## Architecture
- Next.js frontend talks to NestJS GraphQL over HTTP and subscriptions.
- OCR processing is queued and handled asynchronously (BullMQ/Redis).
- Processed images and files are served statically from the backend.
- Frontend subscribes for real-time updates (graphql-ws).

High-level:
- Next.js (App Router) → GraphQL HTTP (queries/mutations)
- Next.js → GraphQL WS (subscriptions)
- NestJS API → BullMQ/Redis → OCR worker
- NestJS serves uploads statically from /uploads

## Tech Stack

Frontend (receipt_ocr_frontend):
- Next.js 14 (App Router), React 18, TypeScript
- Tailwind CSS
- GraphQL via fetch client and graphql-ws for subscriptions
- Auth via React Context and route protection

Backend (receipt_ocr_backend):
- NestJS 11 with Apollo GraphQL
- Prisma ORM (DATABASE_URL configurable)
- BullMQ with Redis for job queueing
- JWT authentication (passport strategies)
- File uploads (Multer) and static file serving (/uploads)
- OCR: node-tesseract, image processing with sharp/jimp

Infra/Runtime:
- Docker/Docker Compose
- Redis
- Node.js 18+

## Quick Start (Docker)

Prerequisites:
- Docker and Docker Compose

Run:
```bash
docker compose up --build
```

Access:
- Frontend: http://localhost:3001
- Backend GraphQL: http://localhost:3000/graphql
- WebSocket (subscriptions): ws://localhost:3000/graphql

In Docker, the frontend rewrites /api/graphql to the backend service (see receipt_ocr_frontend/next.config.ts).

## Local Development

Prerequisites:
- Node.js 18+
- Redis running locally (default: localhost:6379)
- A database for Prisma (set DATABASE_URL; PostgreSQL/MySQL/SQLite supported)
- Optional (if running OCR outside Docker): tesseract-ocr installed on your system

1) Backend
```bash
cd receipt_ocr_backend
npm install

# Create a .env (see Environment Variables below)
# Database
# DATABASE_URL="postgresql://postgres:postgres@localhost:5432/receipt_ocr_challenge?schema=public"

# Redis (for queue and pubsub)
# REDIS_HOST="localhost"
# REDIS_PORT=6379
# REDIS_PASSWORD=""
# REDIS_DB=0
# REDIS_URL="redis://localhost:6379"
# # JWT Authentication
# JWT_SECRET="your-super-secret-jwt-key-change-in-production"
# JWT_EXPIRES_IN="7d"

# LLM configuration
# LLM_PROVIDER="openai"
# LLM_BASE_URL="https://api.hyperbolic.xyz"
# LLM_API_KEY=""
# LLM_MODEL="meta-llama/Llama-3.3-70B-Instruct"

# OCR configuration
# OCR_PROVIDER="tesseract"
# OCR_LANG="eng"
# OCR_PSM="3"
# OCR_DETECT_ORIENTATION="true"

# Storage configuration
# STORAGE_PROVIDER="local"
# UPLOAD_DIR="./uploads"

# Queue Configuration
# QUEUE_CONCURRENCY=5

# Application
# PORT=3000
# NODE_ENV="development"
# FRONTEND_URL="http://localhost:3001"

# Initialize Prisma
npm run prisma:generate
npm run prisma:migrate

# Run in watch mode
npm run start:dev
```

2) Frontend
```bash
cd receipt_ocr_frontend
npm install

# Start dev server (listens on port 3001 by default)
npm run dev
```

Visit http://localhost:3001. The frontend expects:
- HTTP: http://localhost:3000/graphql
- WS: ws://localhost:3000/graphql

You can adjust these in [receipt_ocr_frontend/src/lib/graphql.ts](receipt_ocr_frontend/src/lib/graphql.ts) if needed.

## Project Structure

Top-level:
- [receipt_ocr_backend](receipt_ocr_backend): NestJS GraphQL API and OCR pipeline
- [receipt_ocr_frontend](receipt_ocr_frontend): Next.js web app

Frontend key paths:
- src/app: App Router pages (auth, dashboard, upload, receipts)
- src/components: Navigation, ProtectedRoute
- src/contexts/AuthContext.tsx: Auth state
- src/lib/graphql.ts, src/lib/queries.ts: GraphQL client and operations
- src/types/graphql.ts: GraphQL types

Backend key paths:
- src/modules/auth: Auth/JWT logic
- src/modules/user: User resolvers/services
- src/modules/receipt: Receipt upload, processing, and queries
- src/modules/queue: BullMQ integration
- src/shared: Shared helpers
- prisma/schema.prisma: Database schema

## GraphQL Endpoints

- HTTP: http://localhost:3000/graphql
- WS: ws://localhost:3000/graphql
- Subscriptions use graphql-ws protocol.

Key operations (see [receipt_ocr_frontend/src/lib/queries.ts](receipt_ocr_frontend/src/lib/queries.ts)):
- Mutations: login, register, uploadReceipt, deleteReceipt
- Queries: me, myStats, receipts, receipt
- Subscriptions: receiptCompleted, receiptStatusUpdates

## How to Extend

1) Add user accounts (profiles, roles, providers)
- Backend
  - Update Prisma schema (prisma/schema.prisma) to add profile fields or roles (enum).
  - Run migrations:
    ```bash
    cd receipt_ocr_backend
    npm run prisma:migrate
    ```
  - Extend resolvers/services in:
    - src/modules/user (new fields/queries)
    - src/modules/auth (role-based guards; additional strategies like Google OAuth if desired)
  - Protect GraphQL fields with guards based on roles/permissions.

- Frontend
  - Update forms/pages in:
    - src/app/auth/login
    - src/app/auth/register
  - Extend AuthContext to store role/profile data (src/contexts/AuthContext.tsx).
  - Gate UI with role checks (e.g., show admin features only for admins).

2) Receipt categorization
- Current schema exposes item.category in queries (see [receipt_ocr_frontend/src/lib/queries.ts](receipt_ocr_frontend/src/lib/queries.ts)).
- Backend
  - If needed, formalize categories as an enum/table in Prisma (e.g., Category enum or a Category model).
  - Add an auto-categorization step in the receipt processing service (src/modules/receipt), using store/item heuristics.
  - Add filtering by category to receipt queries.

- Frontend
  - Add category filter controls in Receipts page (src/app/receipts/page.tsx).
  - Display category badges next to items.
  - Optionally add a “bulk recategorize” UI or user-defined category rules.

3) Export data (CSV/JSON)
- Option A: GraphQL field returns a signed URL to a generated export file.
- Option B: GraphQL returns CSV/JSON as a string (practical for small exports).

Backend (example schema change):
```graphql
type Mutation {
  requestReceiptExport(format: ExportFormat!): ExportJob!
}

type Query {
  myExport(id: String!): ExportResult!
}

enum ExportFormat { CSV JSON }
type ExportJob { id: String!, status: String! }
type ExportResult { url: String, content: String, mimeType: String! }
```

- Implement a BullMQ job to generate export (CSV/JSON) from user receipts and save under uploads (served via /uploads).
- Return the file URL (or inline content) from a query.

Frontend
- Add “Export” button in src/app/receipts/page.tsx to call the mutation.
- Poll the export job or subscribe to a job status update.
- When ready, download via URL or present the content for download.

## Troubleshooting

- Images not visible
  - The UI references image URLs like http://localhost:3000/uploads/...
  - Ensure the backend is running and serving /uploads (ServeStaticModule in backend).
- Subscriptions not connecting
  - Confirm ws://localhost:3000/graphql is reachable and Redis is running.
- OCR not working locally
  - Ensure tesseract-ocr is installed if you are not using Docker.