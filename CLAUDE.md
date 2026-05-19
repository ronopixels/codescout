# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

```bash
# Install dependencies
pnpm install

# Start development server (Next.js + FastAPI)
pnpm dev

# Start Next.js only
pnpm next-dev

# Start FastAPI only
pnpm fastapi-dev

# Build the application
pnpm build

# Run linting
pnpm lint

# Start production server
pnpm start

# Install Python dependencies
pip3 install -r requirements.txt
```

## Architecture Overview

This is a hybrid Next.js + FastAPI application with the following structure:

### Frontend (Next.js)
- **Framework**: Next.js 15.4.4 with TypeScript
- **UI Library**: Custom components built with Radix UI primitives
- **Styling**: Tailwind CSS v4
- **State Management**: React hooks with custom auth context (`@/lib/auth`)
- **Routing**: App Router with grouped routes:
  - `(auth)`: Authentication pages (login, get-started, ready-to-go)
  - `(dashboard)`: Protected dashboard pages with sidebar layout

### Backend (FastAPI)
- FastAPI with Pydantic for data validation
- API mapped to `/api/*` routes via Next.js rewrites (excluding `/api/auth/*`)
- Development: Runs on `http://127.0.0.1:5328` with auto-reload
- Production: Deployed as serverless functions on Vercel
- Entry point: `src/app/api/index.py`
- Features automatic API documentation at `/api/docs` and `/api/redoc`

### Authentication
- NextAuth.js handles OAuth (Google & GitHub)
- Auth routes at `/api/auth/*` (handled by Next.js, not FastAPI)
- Protected routes use middleware to check session
- Session data includes user info and OAuth access token

### Key Configuration
- **TypeScript**: Strict mode enabled, path alias `@/*` maps to `./src/*`
- **ESLint**: Extends Next.js recommended configs with custom rules
- **API Routing**: Configured in `next.config.ts` with environment-based rewrites

### Component Structure
- UI components in `src/components/ui/` using compound component patterns
- Feature components organized by domain (billing, dashboard, history, etc.)
- Consistent use of `cn()` utility for className merging
- Icons from `lucide-react` library

### Security Application Context
This appears to be a security monitoring/bot detection dashboard with features for:
- Security rules management
- Team collaboration
- Integration management
- Usage tracking and billing
- Historical security check logs