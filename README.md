# Examora

Examora is a multi-tenant online assessment and proctoring platform built with **Next.js 14**, **NestJS**, **Prisma**, **PostgreSQL**, **Redis**, and **Socket.io**. It is organized as a **pnpm + Turborepo** monorepo with shared domain types and UI primitives.

---

## Portals & Capabilities

### Institute Portal (`/dashboard`)
- **Test Authoring & Publishing**: Create timed tests with attempt limits, shuffle toggles, passing thresholds, negative marking, unique 8-character access codes, and duplicate-test workflows.
- **Section & Question Management**: Organize questions into sections across multiple formats (`MCQ`, `MSQ`, `TRUE_FALSE`, `FILL_BLANK`, `SHORT_ANSWER`, `ESSAY`, `CODING`, `DRAG_DROP`) with rich-text authoring (`TipTap`) and mathematical notation (`KaTeX`).
- **Team & Organization Settings**: Role-based access for `INSTITUTE_ADMIN` and `TEACHER` accounts, member management (`/dashboard/settings/members`), and workspace branding settings (`/dashboard/settings`).
- **Live Monitoring, Analytics & Exports**: Monitor active sessions, inspect score distributions and per-question analytics, review manual grades, and queue Excel workbooks (`ExcelJS`) and PDF scorecards/certificates (`Puppeteer`) via Bull queues.

### Candidate Portal (`/exam/[testId]`, `/results/[attemptId]`, `/verify/[attemptId]`)
- **Lobby & Session Lifecycle**: Candidates join via access code or test link, register custom fields, resume interrupted `IN_PROGRESS` attempts cleanly, and submit answers incrementally.
- **Automated & Hybrid Grading**: Instant evaluation for objective question types (`MCQ`, `MSQ`, `TRUE_FALSE`, `FILL_BLANK`, `DRAG_DROP`) in `GradingProcessor`, with manual review status retention (`GRADING`) when subjective answers are present.
- **Proctoring & Verification**: Browser event logging, optional client-side webcam face detection (`face-api.js`), WebSocket risk updates (`Socket.io`), and public certificate/result verification links (`/verify/[attemptId]`).

### Company Administration Portal (`/company/login`, `/company/dashboard`)
- **Multi-Tenant Governance**: Dedicated super-admin authentication and workspace controls to inspect institutes, plans, and platform metrics (`/company/institutes`, `/company/dashboard`).

---

## Repository Structure

```text
.
├── apps/
│   ├── api/                            # NestJS 10 REST, WebSocket & Bull worker backend
│   │   ├── prisma/
│   │   │   ├── schema.prisma           # PostgreSQL data model & enums
│   │   │   └── seed.ts                 # Idempotent demo data seeder
│   │   ├── src/
│   │   │   ├── analytics/              # Institute & test analytics queries
│   │   │   ├── attempts/               # Attempt history & review endpoints
│   │   │   ├── auth/                   # JWT, refresh token & Google OAuth strategies
│   │   │   ├── common/                 # Prisma, S3/R2 storage, guards, filters, interceptors
│   │   │   ├── company/                # Multi-tenant company admin auth & institutes
│   │   │   ├── exam/                   # Public test lookup, candidate sessions, exam answers
│   │   │   │   └── exam.service.spec.ts
│   │   │   ├── exports/                # Bull processor split by workbook/templates/types
│   │   │   │   ├── exports.controller.ts
│   │   │   │   ├── exports.processor.ts
│   │   │   │   ├── exports.service.ts
│   │   │   │   ├── exports.templates.ts
│   │   │   │   ├── exports.types.ts
│   │   │   │   └── exports.workbook.ts
│   │   │   ├── grading/                # Objective auto-grading & manual score review
│   │   │   │   └── grading.processor.spec.ts
│   │   │   ├── notifications/          # Email queue processor & notification delivery
│   │   │   ├── organizations/          # Tenant settings & member management
│   │   │   ├── proctoring/             # Socket.io gateway & risk event processing
│   │   │   ├── questions/              # Question CRUD & bank operations
│   │   │   ├── sections/               # Test section ordering & management
│   │   │   ├── tests/                  # Test CRUD, publishing & duplication
│   │   │   │   └── tests.service.spec.ts
│   │   │   ├── app.module.ts
│   │   │   └── main.ts                 # Global /api prefix, v1 URI versioning & Swagger
│   │   ├── Dockerfile
│   │   ├── tsconfig.json               # TypeScript config (includes *.spec.ts for lint/tsc)
│   │   └── tsconfig.build.json         # Production build config (excludes test/spec files)
│   └── web/                            # Next.js 14 App Router frontend
│       ├── src/
│       │   ├── app/                    # Route groups: (auth), (company-*), (dashboard), (exam), (results), verify
│       │   ├── components/
│       │   │   ├── analytics/          # Chart & distribution widgets for test analytics
│       │   │   ├── exam/               # Exam lobby, question card, results view & types
│       │   │   ├── providers.tsx       # React Query & global providers
│       │   │   ├── question-form.tsx   # Dynamic multi-type question builder form
│       │   │   └── rich-editor.tsx     # TipTap + KaTeX editor wrapper
│       │   ├── hooks/                  # Auth, tests, company, face detection & socket hooks
│       │   ├── lib/                    # Axios clients, error formatting, payload builders & user display helpers
│       │   └── store/                  # Zustand auth & company session stores
│       └── Dockerfile
├── packages/
│   ├── shared-types/                   # Shared domain enums & API contracts
│   │   └── src/
│   │       ├── analytics.ts
│   │       ├── auth.ts
│   │       ├── common.ts
│   │       ├── enums.ts
│   │       ├── index.ts
│   │       ├── question.ts
│   │       └── test.ts
│   └── ui/                             # Shared Radix + Tailwind components (Button, Card, Dialog, etc.)
├── nginx/
│   └── nginx.conf                      # Reverse proxy routing web, API & WebSockets
├── .github/workflows/ci.yml            # CI pipeline (lint, type-check, API tests, builds)
├── .env.example                        # Root environment variable template
├── .eslintrc.js                        # Shared strict TypeScript ESLint configuration
├── docker-compose.yml                  # Full-stack local/container orchestration
├── pnpm-workspace.yaml
└── turbo.json
```

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Zustand, TanStack Query, React Hook Form, Zod, TipTap, KaTeX, Monaco Editor, Recharts, `face-api.js` |
| **Backend** | NestJS 10, TypeScript, Passport (`passport-jwt`, `passport-google-oauth20`), Bull Queues, Socket.io, Class Validator, Swagger |
| **Database & Cache** | PostgreSQL 16 (Prisma ORM 5), Redis 7 |
| **Exports & Storage** | ExcelJS, Puppeteer, QRCode, Nodemailer, AWS S3 / Cloudflare R2 SDK |
| **Monorepo & QA** | pnpm 9 workspaces, Turborepo 2, ESLint 8 (`@typescript-eslint` v7), Prettier 3, Jest 29 (`ts-jest`) |

---

## Getting Started (Local Development)

### Prerequisites
- **Node.js** `>= 20.0.0`
- **pnpm** `>= 9.0.0` (`corepack enable` or `npm install -g pnpm`)
- **PostgreSQL 16** and **Redis 7** (either via Docker Compose or installed natively)

### 1. Clone and install dependencies
```bash
git clone https://github.com/Insohamdas/online-testing-platform.git
cd online-testing-platform
pnpm install
```

### 2. Configure environment files
Use `.env.example` at the repository root as a reference for your environment configuration:

- **API environment** (`apps/api/.env`):
  Copy `.env.example` and adjust `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `COMPANY_JWT_SECRET`, `EXAM_LINK_SECRET`, `ATTEMPT_SESSION_SECRET`, `FRONTEND_URL`, and optional OAuth/SMTP/S3 settings.
- **Web environment** (`apps/web/.env.local`):
  ```env
  NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1
  NEXT_PUBLIC_SOCKET_URL=http://localhost:4000
  ```

### 3. Start PostgreSQL and Redis
Using Docker Compose:
```bash
docker compose up postgres redis -d
```
*(Or ensure your local PostgreSQL and Redis services match `DATABASE_URL` and `REDIS_URL` in `apps/api/.env`.)*

### 4. Generate Prisma client, push schema, and seed data
```bash
pnpm db:generate
pnpm db:push
pnpm db:seed
```

#### Default Seeded Demo Accounts
| Role | Portal | Email | Password |
|---|---|---|---|
| `COMPANY_ADMIN` | `/company/login` | `admin@company.demo` | `Company@1234` |
| `INSTITUTE_ADMIN` | `/login` | `admin@examora.demo` | `Admin@1234` |
| `TEACHER` | `/login` | `teacher@examora.demo` | `Admin@1234` |

### 5. Start the development servers
```bash
pnpm dev
```

- **Web Application**: http://localhost:3000
- **API Base URL**: http://localhost:4000/api/v1
- **Swagger Docs**: http://localhost:4000/api/docs

---

## Docker Compose Deployment

To run the full stack (`postgres`, `redis`, `api`, `web`, and `nginx`) in containers, configure `.env` from `.env.example` and start all services:

```bash
docker compose up --build -d
```

---

## Monorepo Scripts

| Script | Description |
|---|---|
| `pnpm dev` | Run Next.js (`apps/web`) and NestJS (`apps/api`) concurrently in watch mode |
| `pnpm build` | Build production bundles for `@examora/api` and `@examora/web` |
| `pnpm lint` | Run ESLint across all 4 workspace packages |
| `pnpm lint:fix` | Auto-fix ESLint issues across workspaces |
| `pnpm type-check` | Run `tsc --noEmit` across all workspaces |
| `pnpm test` | Run Jest unit tests (`apps/api`) |
| `pnpm format` | Format codebase with Prettier |
| `pnpm db:generate` | Generate Prisma Client into `apps/api/src/generated/prisma` |
| `pnpm db:push` | Push `prisma/schema.prisma` changes to PostgreSQL |
| `pnpm db:seed` | Populate initial demo organization, users, and sample tests |
| `pnpm db:studio` | Open Prisma Studio GUI |

---

## Quality Gates & Testing

Unit tests in `apps/api/src/` cover core authorization, exam-session lifecycle, and grading logic:
- [`tests.service.spec.ts`](apps/api/src/tests/tests.service.spec.ts) — test creation, access-code generation, role authorization, publishing guards, and soft deletion.
- [`exam.service.spec.ts`](apps/api/src/exam/exam.service.spec.ts) — public test access checks, resuming `IN_PROGRESS` attempts without blocking `maxAttempts`, option sanitization, time-limit validation, and grading queue submission.
- [`grading.processor.spec.ts`](apps/api/src/grading/grading.processor.spec.ts) — automated grading (`MCQ`, `MSQ`, `TRUE_FALSE`, `FILL_BLANK`), negative-mark clamping, manual-review status retention for subjective questions, and grading event emission.

Run all checks locally before committing:
```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```
