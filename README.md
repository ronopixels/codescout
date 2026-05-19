# SecureBot Frontend

A Next.js + FastAPI application for security monitoring and bot detection.

## 🚀 Quick Start

```bash
# Clone the repository
git clone https://github.com/your-org/codescout.git
cd codescout/frontend

# Copy environment variables
cp .env.local.example .env.local
# Edit .env.local with your values

# Run the development setup
pnpm dev
```

That's it! The setup script will:
- ✅ Check all requirements (Node.js, Python, etc.)
- ✅ Verify environment variables
- ✅ Install dependencies automatically
- ✅ Start all development servers
- ✅ Set up ngrok for webhooks (if installed)

## 📋 What Gets Started

1. **Next.js Frontend** - http://localhost:3000
2. **FastAPI Backend** - http://localhost:5328
3. **Prisma DB Studio** - http://localhost:5555
4. **API Documentation** - http://localhost:5328/docs
5. **ngrok Tunnel** (optional) - For GitHub webhooks

## 🔧 Prerequisites

- Node.js 18+ 
- Python 3.8+
- pnpm (`npm install -g pnpm`)
- PostgreSQL database

### Optional Tools

**ngrok** (for GitHub webhooks):
```bash
# macOS
brew install ngrok/ngrok/ngrok

# Sign up at https://ngrok.com
ngrok config add-authtoken YOUR_TOKEN
```

## 🔑 Environment Variables

Required in `.env.local`:
```env
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/codescout

# NextAuth
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=generate-a-secure-secret-key

# OAuth Providers
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GITHUB_CLIENT_ID=your-github-oauth-client-id
GITHUB_CLIENT_SECRET=your-github-oauth-client-secret

# GitHub App (for bot functionality)
GITHUB_APP_ID=your-github-app-id
GITHUB_APP_PRIVATE_KEY=your-github-app-private-key
```

Optional:
```env
# For webhooks
GITHUB_APP_WEBHOOK_SECRET=your-webhook-secret

# For payments
STRIPE_SECRET_KEY=your-stripe-secret-key
STRIPE_PUBLISHABLE_KEY=your-stripe-publishable-key
```

## 🔐 OAuth Configuration

### Required OAuth Callback URLs

When setting up OAuth providers, use these callback URLs:

#### Google OAuth
- **Authorized redirect URI**: `http://localhost:3000/api/auth/callback/google`
- Configure at: [Google Cloud Console](https://console.cloud.google.com/)

#### GitHub OAuth 
- **Authorization callback URL**: `http://localhost:3000/api/auth/callback/github`
- Development: [CodeScout OAuth App (Development)](https://github.com/organizations/secureframe/settings/applications/3105936)
- Production: [CodeScout OAuth App (Production)](https://github.com/organizations/secureframe/settings/applications/2349527)
- Note: This is different from the [GitHub App](https://github.com/organizations/secureframe/settings/apps/codescout) which is used for bot functionality

## 📦 Installation

1. Install dependencies:
```bash
pnpm install
pip3 install -r requirements.txt
```

2. Copy and configure environment variables:
```bash
cp .env.local.example .env.local
# Edit .env.local with your credentials
```

3. Set up the database:
```bash
# Easy setup (interactive)
pnpm db:setup

# This will:
# - Check PostgreSQL installation
# - Create the database
# - Run migrations
# - Seed initial data
```

## 🏃‍♂️ Development

```bash
# Standard development (with all checks)
pnpm dev

# Simple development (skip checks)
pnpm dev:simple

# With webhook support (manual)
pnpm webhook-dev

# Run Next.js only
pnpm next-dev

# Run FastAPI only
pnpm fastapi-dev

# Run linting
pnpm lint

# Build for production
pnpm build

# Start production server
pnpm start
```

## 🗄️ Database Management

```bash
# Setup database (interactive - creates DB, runs migrations, seeds)
pnpm db:setup

# Reset database (drops and recreates with fresh schema)
pnpm db:reset

# Run migrations only
pnpm db:migrate

# Seed database with initial data
pnpm db:seed

# Open Prisma Studio (GUI for database)
pnpm db:studio
```

### Manual Database Setup

If you prefer manual setup:
```bash
# Create database
createdb codescout_dev

# Update .env.local with your DATABASE_URL
DATABASE_URL=postgresql://username@localhost:5432/codescout_dev

# Run Prisma migrations
npx prisma db push

# Generate Prisma client
npx prisma generate
```

## 🏗️ Architecture

- **Frontend**: Next.js 15 with TypeScript, Tailwind CSS v4, Radix UI
- **Backend**: FastAPI with automatic API documentation at `/api/docs`
- **Database**: PostgreSQL with comprehensive schema
- **Authentication**: NextAuth with Google and GitHub OAuth providers
- **Routing**: App Router with grouped routes for auth and dashboard

### Key Configuration
- **TypeScript**: Strict mode enabled, path alias `@/*` maps to `./src/*`
- **ESLint**: Extends Next.js recommended configs with custom rules
- **API Routing**: Configured in `next.config.ts` with environment-based rewrites

### Component Structure
- UI components in `src/components/ui/` using compound component patterns
- Feature components organized by domain (billing, dashboard, history, etc.)
- Consistent use of `cn()` utility for className merging
- Icons from `lucide-react` library

## 🐛 Troubleshooting

### "ngrok is not installed"
- Webhooks won't work locally without ngrok
- The app will still run, just without webhook support
- Install ngrok to enable webhook testing

### "Missing environment variables"
- Copy `.env.local.example` to `.env.local`
- Fill in all required values
- Get OAuth credentials from Google/GitHub

### "Python/pip not found"
- Install Python 3.8+ from python.org
- Ensure `python3` and `pip3` are in your PATH

### Database Connection Issues
- Ensure PostgreSQL is running
- Check DATABASE_URL in `.env.local`
- Verify database exists: `psql -l | grep codescout`

## 🔍 Debugging

- **Next.js Logs**: Check the terminal running `pnpm dev`
- **FastAPI Logs**: Same terminal, different process
- **ngrok Inspector**: http://127.0.0.1:4040 (when ngrok is running)
- **Network Tab**: Browser DevTools for API calls

## 📚 Next Steps

1. Set up your GitHub App for webhook testing
2. Configure OAuth apps for authentication
3. Connect to a PostgreSQL database
4. Review the database schema in `database-schema.sql`
5. Check CLAUDE.md for development guidelines

## 🤝 Contributing

Please read CLAUDE.md for development guidelines and coding standards.

Happy coding! 🎉