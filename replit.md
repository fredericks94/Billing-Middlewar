# AI Email → JobTread Billing Middleware

## Overview

This is an AI-powered email intake and billing middleware for construction companies. The system automatically processes vendor invoices received via email, extracts relevant data using OpenAI, and integrates with JobTread for billing management. Key features include:

- AI-powered invoice data extraction with confidence scoring
- Human review queue for flagged or low-confidence items
- Audit logging for complete traceability
- Dashboard with processing statistics
- Approve/reject workflow for vendor bills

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
- **JobTread API**: Target billing system for approved invoices (integration pending)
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