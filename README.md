# Online Testing Platform (ExamForge)

A modern, full-stack, enterprise-grade online testing and proctoring platform built with **Next.js 14**, **NestJS**, **Prisma ORM**, **PostgreSQL**, **Redis**, and **Socket.io**.

---

## 🚀 Overview

**Online Testing Platform** is designed for educational institutions, enterprises, and certification providers to build, deliver, proctor, and grade online exams securely at scale.

### Key Capabilities
- **Candidate Assessment Portal**: Real-time timer, auto-saving answer engine, multi-question format support (MCQs, coding challenges with Monaco Editor, math formulas with KaTeX, subjective rich-text with TipTap).
- **Live AI & Proctoring**: Real-time Socket.io proctoring events, tab-switch and fullscreen detection, webcam face detection flags, and dynamic candidate risk scoring.
- **Enterprise Management**: Multi-tenant organization structure, teacher/admin roles, question banks, section-based exam builder, and automated test publishing.
- **Automated & Manual Grading**: Instant grading for objective question types, teacher scoring workflows for subjective questions, and performance rubrics.
- **Async Queue & Reporting**: Bull queue backed by Redis for asynchronous PDF certificate and Excel report generation via Puppeteer and ExcelJS.
- **Modern Monorepo**: Managed with **Turborepo** and **pnpm** for rapid builds and shared packages (`@examforge/shared-types`, `@examforge/ui`).

---

## 🏗 Architecture

```
├── apps/
│   ├── web/                    # Next.js 14 App Router frontend
│   │   ├── src/
│   │   │   ├── app/            # App routes (auth, dashboard, exam-taking, analytics)
│   │   │   ├── components/     # UI & Feature components (shadcn/ui, Tailwind)
│   │   │   ├── hooks/          # React hooks & TanStack Query hooks
│   │   │   └── lib/            # Axios API client, auth & socket utilities
│   │   └── Dockerfile
│   └── api/                    # NestJS API backend
│       ├── src/
│       │   ├── auth/           # JWT & OAuth authentication
│       │   ├── company/        # Enterprise & multi-tenant administration
│       │   ├── tests/          # Test creation, publishing, and scheduling
│       │   ├── questions/      # Question bank & section manager
│       │   ├── attempts/       # Exam session lifecycle & candidate submissions
│       │   ├── proctoring/     # Socket.io gateway & proctoring risk engine
│       │   ├── grading/        # Auto-grading and manual grading review
│       │   ├── exports/        # Bull queue PDF / Excel export processor
│       │   └── notifications/  # Event-driven email & app notifications
│       ├── prisma/             # Prisma schema & seed script
│       └── Dockerfile
├── packages/
│   ├── shared-types/           # Shared TypeScript interfaces & DTOs
│   └── ui/                     # Reusable design system components
├── nginx/                      # Nginx reverse proxy configuration
├── docker-compose.yml          # Production & local orchestrator
└── turbo.json                  # Turborepo task pipeline configuration
```

---

## 🛠 Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Monaco Editor, KaTeX, TipTap, Recharts |
| **Backend** | NestJS 10, TypeScript, Passport JWT, Socket.io, Bull Queue |
| **Database & Cache** | PostgreSQL 16 (via Prisma ORM), Redis 7 |
| **Storage & Export** | AWS S3, Puppeteer, ExcelJS |
| **Monorepo Tooling** | Turborepo 2, pnpm workspaces |
| **Infrastructure** | Docker, Docker Compose, Nginx |

---

## 🏁 Getting Started

### Prerequisites
- **Node.js** `>= 20.0.0`
- **pnpm** `>= 9.0.0` (`npm install -g pnpm`)
- **Docker & Docker Compose** (for running PostgreSQL and Redis locally)

### 1. Clone the repository
```bash
git clone https://github.com/Insohamdas/online-testing-platform.git
cd online-testing-platform
```

### 2. Install dependencies
```bash
pnpm install
```

### 3. Environment configuration
Copy the example environment file and configure your credentials:
```bash
cp .env.example .env
cp apps/api/.env.example apps/api/.env 2>/dev/null || true
cp apps/web/.env.example apps/web/.env.local 2>/dev/null || true
```

### 4. Start local backing services (Database & Cache)
```bash
docker compose up postgres redis -d
```

### 5. Setup database schema & seed
```bash
# Generate Prisma Client
pnpm db:generate

# Run schema migrations or push
pnpm db:push

# Seed demo data
pnpm db:seed
```

### 6. Run development servers
```bash
pnpm dev
```
- **Web App**: [http://localhost:3000](http://localhost:3000)
- **API Server**: [http://localhost:4000](http://localhost:4000)
- **API Swagger Documentation**: [http://localhost:4000/api/docs](http://localhost:4000/api/docs)
- **Prisma Studio**: `pnpm db:studio`

---

## 🐳 Full-Stack Docker Deployment

To build and run all services (PostgreSQL, Redis, NestJS API, Next.js Web, and Nginx reverse proxy) in Docker:

```bash
docker compose up --build -d
```

---

## 📜 Monorepo Scripts

| Command | Action |
|---|---|
| `pnpm dev` | Start all applications concurrently in dev mode |
| `pnpm build` | Build all apps and packages using Turborepo cache |
| `pnpm lint` | Run ESLint across all workspaces |
| `pnpm type-check` | Run TypeScript validation |
| `pnpm test` | Execute unit test suites |
| `pnpm test:e2e` | Run end-to-end tests |
| `pnpm db:studio` | Launch Prisma Studio GUI |

---

## 📄 License
This project is licensed under the [MIT License](LICENSE).
