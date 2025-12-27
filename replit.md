# DPS Plastering - Invoice Processing System

## Overview

This is an AI-powered email intake and billing middleware for DPS Plastering. The system automatically processes vendor invoices received via email, extracts relevant data using OpenAI, and syncs approved bills to both **JobTread** and **Xero**. Key features include:

- AI-powered invoice data extraction with confidence scoring
- Human review queue for flagged or low-confidence items  
- Dual integration: JobTread (project management) + Xero (accounting)
- Audit logging for complete traceability
- Dashboard with processing statistics
- Approve/reject workflow for vendor bills
- DPS Plastering branded design (teal/cyan theme with light/dark mode)

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React with TypeScript
- **Routing**: Wouter (lightweight client-side router)
- **State Management**: TanStack React Query for server state
- **UI Components**: shadcn/ui with Radix UI primitives
- **Styling**: Tailwind CSS with CSS variables for theming
- **Design System**: Material Design with Carbon Design influences, supporting light/dark themes

### Backend Architecture
- **Runtime**: Node.js with Express
- **Language**: TypeScript with ESM modules
- **API Style**: RESTful JSON API under `/api` prefix
- **Build Tool**: Vite for frontend, esbuild for server bundling

### Data Storage
- **Database**: PostgreSQL with Drizzle ORM
- **Schema Location**: `shared/schema.ts` contains all table definitions
- **Migrations**: Drizzle Kit with `db:push` command
- **Current Storage**: In-memory storage implementation exists as fallback (`server/storage.ts`)

### AI Integration
- **Provider**: OpenAI via Replit AI Integrations
- **Environment Variables**: `AI_INTEGRATIONS_OPENAI_API_KEY` and `AI_INTEGRATIONS_OPENAI_BASE_URL`
- **Confidence Threshold**: 0.80 for auto-approval decisions
- **Structured Output**: JSON schema validation with Zod for AI responses

### Key Design Patterns
- **Shared Types**: Zod schemas in `shared/schema.ts` used for both database and API validation
- **Path Aliases**: `@/` for client source, `@shared/` for shared code
- **Component Structure**: Feature components in `client/src/components/`, UI primitives in `client/src/components/ui/`

## External Dependencies

### APIs and Services
- **OpenAI API**: For invoice data extraction and document classification
- **JobTread API**: Construction project management - receives approved bills
- **Xero API**: Accounting system - receives approved bills for financial tracking
- **PostgreSQL**: Primary database via `DATABASE_URL` environment variable

### Required Environment Variables
- `DATABASE_URL`: PostgreSQL connection string
- `AI_INTEGRATIONS_OPENAI_API_KEY`: OpenAI API key
- `AI_INTEGRATIONS_OPENAI_BASE_URL`: OpenAI API base URL

### Key NPM Packages
- `drizzle-orm` / `drizzle-kit`: Database ORM and migrations
- `openai`: OpenAI SDK for AI processing
- `express`: HTTP server framework
- `zod`: Schema validation
- `@tanstack/react-query`: Client-side data fetching
- `react-day-picker` / `date-fns`: Date handling