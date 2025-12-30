# DPS Plastering - Invoice Processing System

## Overview

This is an AI-powered email intake and billing middleware for DPS Plastering. The system automatically processes vendor invoices received via email, extracts relevant data using OpenAI, and syncs approved bills to both **JobTread** and **Xero**. Key features include:

- **Outlook Email Integration**: Direct connection to Microsoft 365 mailbox via Replit connector
- AI-powered invoice data extraction with confidence scoring
- Human review queue for flagged or low-confidence items  
- Dual integration: JobTread (project management) + Xero (accounting)
- AI chatbot assistant for querying invoice data
- Audit logging for complete traceability
- Dashboard with processing statistics
- Approve/reject workflow for vendor bills
- DPS Plastering branded design (teal/cyan theme with light/dark mode)
- **GPS Time Tracking** (separate module from invoice processing):
  - Employee management (name, phone, email, hourly rate, employee number, active status)
  - Mobile-optimized time clock with GPS location capture at clock in/out
  - Timesheets page with filtering by employee, date range, and approval status
  - Approval workflow for supervisors/office staff
  - Payroll export functionality
  - **Travel Time/Mileage Tracking** (completely separate from work hours):
    - Dual-mode Time Clock: "Travel" button vs "Start Work" button
    - GPS distance calculation using Haversine formula (start → end coordinates)
    - Travel status display with live timer and destination job
    - "Arrived - Start Work" flow: completes travel AND starts work in one action
    - Timesheets shows Travel entries (amber badges) separate from Work entries
    - Travel summary cards: Travel Hours, Travel KM
    - Type filter: All / Work Only / Travel Only
    - Separate approval workflow for travel segments
- **Enhanced Job Management**:
  - Jobs page with list view, search, status filters, and favorites toggle
  - Job Details page showing job info, linked time entries, linked invoices, and cost summary
  - Per-user favorite/pin jobs for quick access
  - Labor cost calculation (time entries hours x employee hourly rate)
  - Material cost calculation (approved invoices linked to job)
- **Digital Takeoffs with PDF Measurement**:
  - Upload PDF plans to takeoffs for on-screen measurement
  - PDF viewer with pdf.js rendering and Konva overlay
  - Per-page scale calibration (draw reference line, enter real-world dimension)
  - Measurement tools: Line (length), Rectangle (area), Polygon (area), Count (markers)
  - Automatic conversion to standard units (meters for length, sqm for area)
  - Zoom and pan controls for detailed plan navigation
  - Real-time measurement display while drawing
- **AI Scope of Works Generator**:
  - Analyzes uploaded PDF construction plans using GPT-4o vision
  - Generates comprehensive scope documents for plastering, insulation, ceiling battens, and cornices
  - Covers: Plasterboard types (10mm/13mm/fire-rated/water-resistant), insulation R-values, ceiling framing systems (Rondo/steel/timber), cornice profiles (55mm/75mm/90mm), stopping levels (L3/L4/L5)
  - Two-tab document viewer: Markdown document + structured scope items
  - Edit/preview toggle with save functionality
  - Copy to clipboard and download as .txt export
  - Generation metadata: pages analyzed, AI confidence percentage
  - Status tracking: draft/finalized
  - Accessible from Takeoff details page with "Generate Scope of Works" button
- **Job Budgets**:
  - Set labor, materials, overhead, and contingency budgets per job
  - Budget vs Actual tracking with visual progress bars
  - Color-coded status: green (on track), amber (warning 80%+), red (over budget)
  - Edit budget dialog on Job Details page
- **Parameters / Formulas System**:
  - Define reusable calculation formulas (e.g., "plaster_per_sqm = area * 1.1 * unitRate")
  - Categories: materials, labor, equipment, overhead
  - Variables can source from takeoff measurements or manual entry
  - Parameters can feed into quotes, purchase orders, and work orders
- **Purchase Orders**:
  - Create and manage vendor purchase orders
  - Status workflow: Draft, Sent, Confirmed, Delivered, Cancelled
  - Link to jobs and takeoffs for quantity derivation
  - Auto-generated PO numbers (PO-0001 format)
- **Work Orders / Job Orders**:
  - Create work assignments for field workers
  - Status workflow: Draft, Scheduled, In Progress, Completed, Cancelled
  - Priority levels: Low, Normal, High, Urgent
  - Schedule with date/time and estimated hours
  - Link to jobs, takeoffs, and employees
  - Auto-generated order numbers (WO-0001 format)
- **Business Costing**:
  - Employee cost calculator: Base wage + on-costs (super, workers comp, leave loading, etc.)
  - Business overhead tracker: Premises, vehicles, equipment, insurance, admin costs
  - Charge-out rate calculator: Formula = Total Cost / (1 - Target Margin)
  - Per-employee cost breakdown table showing true hourly cost for each worker
  - Configurable on-cost percentages and billable hours settings
  - Overhead distribution across all field workers' billable hours
- **Productivity Features**:
  - Advanced invoice filtering (date range, amount range, vendor, due status)
  - Dashboard quick actions (sync emails, upload invoice, view pending, sync JobTread)
  - Favorite/pin jobs for quick access
  - Dashboard widget customization (show/hide, reorder widgets, layout modes)
  - Email notifications for new and high-value invoices
  - Due date reminders and alerts (due soon within 7 days, overdue)
  - Two-way Xero payment sync (sync payment status back to app)
  - Attach additional documents/photos to invoices
  - Export invoices to CSV and PDF reports
  - Duplicate invoice detection with hash-based matching
  - Split invoices across multiple jobs with proportional allocation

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
- **Storage Class**: DatabaseStorage in `server/storage.ts` (fully database-backed, data persists across restarts)

### Automatic Sync Scheduler
- **Email Sync**: Every 30 minutes, processes unread emails from the "invoices" folder (14-day lookback)
  - Initial sync runs 30 seconds after server startup to ensure server is ready
  - Full AI extraction pipeline: PDF-to-image conversion, vision analysis, text extraction
  - Automatically marks processed emails as read in Outlook
- **JobTread Sync**: Every 24 hours, syncs jobs and vendors from JobTread (max 100 each)
- **Payment Sync**: Every hour, syncs payment status between Xero and JobTread
- **Auto-start**: All schedulers start automatically when server launches
- **Scheduler endpoints**:
  - `GET /api/scheduler/status`: Check scheduler status
  - `POST /api/scheduler/start`: Start all schedulers
  - `POST /api/scheduler/stop`: Stop all schedulers
  - `POST /api/scheduler/sync-emails`: Manually trigger email sync with full AI processing
  - `POST /api/scheduler/sync-jobtread`: Manually trigger JobTread sync

### AI Integration
- **Provider**: OpenAI via Replit AI Integrations
- **Environment Variables**: `AI_INTEGRATIONS_OPENAI_API_KEY` and `AI_INTEGRATIONS_OPENAI_BASE_URL`
- **Confidence Threshold**: 0.80 for auto-approval decisions
- **Structured Output**: JSON schema validation with Zod for AI responses

### Key Design Patterns
- **Shared Types**: Zod schemas in `shared/schema.ts` used for both database and API validation
- **Path Aliases**: `@/` for client source, `@shared/` for shared code
- **Component Structure**: Feature components in `client/src/components/`, UI primitives in `client/src/components/ui/`

### Email Integration
- **Provider**: Microsoft Outlook via Replit Outlook Connector
- **Client**: Microsoft Graph API (`@microsoft/microsoft-graph-client`)
- **Location**: `server/outlook.ts` contains the Outlook API client
- **Features**: Fetch emails, list folders, process attachments, mark as read
- **Email endpoints**:
  - `GET /api/email/status`: Check connection status
  - `GET /api/email/folders`: List mail folders
  - `GET /api/email/recent`: Fetch recent emails from folder
  - `GET /api/email/unread`: Fetch unread emails
  - `POST /api/email/:messageId/process`: Process single email through AI
  - `POST /api/email/sync`: Bulk sync unread emails

### JobTread Integration
- **Provider**: JobTread via Pave API (GraphQL-like query language)
- **Location**: `server/jobtread.ts` contains the JobTread API service
- **Auth**: Grant key stored as `JOBTREAD_GRANT_KEY` environment secret
- **Features**: Search jobs/vendors, create vendor bills, find or create vendors automatically, fetch customer invoices
- **Job Filtering**: Jobs with status "new lead", "estimating", or "waiting for approval" are automatically excluded from sync (case-insensitive). Jobs with empty/blank status are also excluded.
- **JobTread endpoints**:
  - `GET /api/jobtread/status`: Check JobTread connection status
  - `POST /api/jobtread/connect`: Test connection and save organization settings
  - `POST /api/jobtread/disconnect`: Disconnect JobTread
  - `GET /api/jobtread/jobs`: Search jobs in JobTread
  - `GET /api/jobtread/vendors`: Search vendors in JobTread
  - `POST /api/jobtread/sync/:id`: Sync approved bill to JobTread
  - `GET /api/jobtread/bills`: Get recent vendor bills from JobTread
  - `GET /api/jobtread/customer-invoices`: Get customer invoices (sales invoices) from JobTread
  - `GET /api/jobtread/customer-invoices/:id`: Get single customer invoice by ID
  - `POST /api/jobtread/customer-invoices/:id/sync-xero`: Push customer invoice to Xero as sales invoice (ACCREC)

### Xero Integration
- **Provider**: Xero Accounting via OAuth 2.0
- **Location**: `server/xero.ts` contains Xero API service
- **Auth Flow**: OAuth 2.0 with PKCE, 30-min access tokens, 60-day refresh tokens
- **Token Storage**: PostgreSQL `xero_tokens` table with automatic refresh
- **Features**: Create bills (ACCPAY invoices), create sales invoices (ACCREC), vendor/customer matching/creation, GST handling, chart of accounts sync
- **Xero endpoints**:
  - `GET /api/xero/status`: Check Xero connection status
  - `GET /api/xero/authorize`: Start OAuth flow, returns auth URL
  - `GET /api/xero/callback`: OAuth callback handler
  - `POST /api/xero/disconnect`: Revoke Xero connection
  - `POST /api/xero/sync/:id`: Sync approved bill to Xero
  - `GET /api/xero/accounts`: Get chart of accounts (expense account codes/cost codes)
- **Invoice Types**:
  - ACCPAY: Vendor bills (accounts payable) - for expenses
  - ACCREC: Sales invoices (accounts receivable) - for customer invoices from JobTread

### PDF Attachment Storage
- **Provider**: Replit Object Storage (Google Cloud Storage backend)
- **Location**: `server/attachmentStorage.ts` - attachment save/download service
- **Storage Path**: Private object directory for invoice PDFs
- **Features**: Save PDF from email, stream PDFs directly for viewing, signed download URLs
- **Attachment endpoints**:
  - `GET /api/emails/:id/attachment`: Stream PDF directly (opens in browser) - primary method
  - `GET /api/emails/:id/attachment-url`: Get signed download URL for PDF attachment
  - `POST /api/uploads/request-url`: Request presigned URL for file upload
- **Security Note**: Currently uses audit logging for access tracking. User authentication should be added when implementing login functionality.
- **Database Fields**: `attachmentPath`, `attachmentName`, `attachmentContentType` on processed_emails table

## External Dependencies

### APIs and Services
- **Microsoft Graph API**: For Outlook email fetching (via Replit connector)
- **OpenAI API**: For invoice data extraction and document classification
- **JobTread API**: Construction project management - receives approved bills
- **Xero API**: Accounting system - receives approved bills for financial tracking
- **PostgreSQL**: Primary database via `DATABASE_URL` environment variable

### Required Environment Variables
- `DATABASE_URL`: PostgreSQL connection string
- `AI_INTEGRATIONS_OPENAI_API_KEY`: OpenAI API key
- `AI_INTEGRATIONS_OPENAI_BASE_URL`: OpenAI API base URL
- `REPLIT_CONNECTORS_HOSTNAME`: Replit connectors hostname (auto-configured)
- `JOBTREAD_GRANT_KEY`: JobTread API grant key (optional, for JobTread integration)
- `XERO_CLIENT_ID`: Xero OAuth app client ID (optional, for Xero integration)
- `XERO_CLIENT_SECRET`: Xero OAuth app client secret (optional, for Xero integration)

### Key NPM Packages
- `@microsoft/microsoft-graph-client`: Microsoft Graph API for Outlook
- `drizzle-orm` / `drizzle-kit`: Database ORM and migrations
- `openai`: OpenAI SDK for AI processing
- `express`: HTTP server framework
- `zod`: Schema validation
- `@tanstack/react-query`: Client-side data fetching
- `react-day-picker` / `date-fns`: Date handling