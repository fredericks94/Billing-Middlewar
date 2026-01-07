# CrewIQ - Smart Construction Platform

## Overview

This project is CrewIQ, a smart construction management platform powered by AI. Its primary purpose is to automate the processing of vendor invoices received via email, extract key data using AI, and sync approved bills to both **JobTread** (project management) and **Xero** (accounting). The system also includes modules for GPS Time Tracking (including travel), enhanced Job Management with digital takeoffs and AI Scope of Works generation, Job Budgeting, and Business Costing. The core ambition is to streamline administrative tasks, improve data accuracy, and provide comprehensive financial and project oversight for construction operations.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend
- **Framework**: React with TypeScript
- **State Management**: TanStack React Query
- **UI**: shadcn/ui, Radix UI, Tailwind CSS
- **Design System**: Material Design with Carbon Design influences, supporting light/dark themes.

### Backend
- **Runtime**: Node.js with Express
- **Language**: TypeScript (ESM modules)
- **API Style**: RESTful JSON API.

### Data Storage
- **Database**: PostgreSQL with Drizzle ORM.
- **Storage**: Replit Object Storage for PDF attachments.

### Automatic Sync and AI Integration
- **Email Sync**: Processes unread emails from the "invoices" folder every 30 minutes, using OpenAI for AI extraction with a confidence threshold of 0.80 for auto-approval.
- **JobTread Sync**: Syncs jobs and vendors daily. Comprehensive data sync available via `/api/jobtread/sync-all-data` endpoint for employees, time entries, budgets, quotes, and invoices.
- **Payment Sync**: Syncs payment statuses hourly between Xero and JobTread.
- **AI Integration**: Uses OpenAI via Replit AI Integrations for invoice data extraction, with Zod for JSON schema validation of AI responses.

### JobTread API Field Limitations
- **Maximum Query Size**: 100 records per request (API enforced)
- **Memberships**: Use `memberships` to fetch organization members (not `users`); returns ALL members including customers, vendors, AND employees - API provides no way to distinguish member types; user `email` field not available
- **Time Entries**: No `hours` or `description` fields; calculate hours from `startedAt`/`endedAt` timestamps; filtering by `job.id` is NOT supported (must fetch all and filter locally)
- **Documents**: Valid types are `bidRequest`, `customerInvoice`, `customerOrder`, `vendorBill`, `vendorOrder` (not `quote`, `estimate`, or `invoice`)
- **No Pagination**: `pageInfo` doesn't exist on documents; use single queries with size limit
- **CRITICAL - No Financial Data on Documents**: The JobTread API does NOT expose financial data for documents through ANY query method:
  - `total` field: Does not exist (bulk or individual document queries)
  - `lineItems` field: Does not exist (bulk or individual document queries)
  - `dueDate` field: Does not exist (bulk or individual document queries)
  - Error: "The field 'total' does not exist at 'document'" / "The field 'lineItems' does not exist at 'document'"
  - **Result**: Vendor bills and customer invoices can only sync metadata (number, status, dates) - NOT dollar amounts
  - **WORKAROUND**: Budget data CAN be synced with totals using `job.costItems` which DO expose pricing fields
- **Job Fields**: `customer` field does NOT exist on job object; customer info comes from documents or members; `total`, `price`, `cost`, `margin` fields don't exist on jobs directly
- **Dates**: Use `createdAt` for document dates (not `date`)
- **Line Items/Cost Items**: Not included in bulk document queries; use `job { costItems { nodes { ... } } }` to fetch individual job budget items; sync processes 20 jobs per request to avoid rate limits
- **Budget Item Fields**: Use `quantity`, `unitCost`, `plannedCost` (not `estimatedQty`, `estimatedUnitCost`, `estimatedTotal`) - THESE WORK and provide actual pricing data

### Key Design Patterns
- **Shared Types**: Zod schemas for database and API validation.
- **Component Structure**: Feature-based organization for React components.

### Navigation Structure (JobTread-Style)
The sidebar is organized into 10 top-level collapsible modules with role-based access control:
1. **Home** - Dashboard, Action Required, My Work (`/`, `/home/*`)
2. **Messages** - Job-scoped messaging with Internal/Client/Vendor channels (`/messages`)
3. **Schedule** - Company/Jobs/Crew Schedule, Time Clock, Timesheets, Payroll (`/schedule/*`)
4. **Financial** - Dashboard, Vendor Bills, Vendor Payments, Client Invoicing, Receipts, Profitability (`/financial/*`) - Admin/PM/Director only
5. **Jobs** - All Jobs, Board View, List View, New Job (`/jobs/*`)
6. **Documents** - Invoices, Quotes, Purchase Orders, Work Orders, Variations (`/documents/*`) - Admin/PM/Director only
7. **Vendors** - All Vendors, Board View, List View (`/vendors/*`) - Admin/PM/Director only
8. **Files** - Plans, Photos, Uploads, Takeoffs (`/files/*`)
9. **Reports** - Jobs, Labour, Vendors, Documents, Compliance reports (`/reports/*`) - Admin/PM/Director only
10. **Settings** - Users, Employees, Templates, Approvals, Integrations (`/settings/*`)

Portal routes are namespaced: `/portal/client/:jobId`, `/portal/vendor/*`

### Feature Specifications
- **Invoice Processing**: AI-powered data extraction, human review queue, audit logging, dashboard, approve/reject workflow, duplicate detection, split invoice functionality.
- **GPS Time Tracking**: Employee management, mobile-optimized time clock with GPS, timesheets, approval workflow, payroll export, separate travel time/mileage tracking with GPS distance calculation.
- **Job Management**: List view, search, detailed job page with a 3-column layout (job info, activity timeline, pending items), financial dashboard, quick actions, labor and material cost calculation.
- **Digital Takeoffs**: PDF plan uploads, on-screen measurement tools (line, rectangle, polygon, count) with scale calibration, zoom/pan.
- **AI Scope of Works Generator**: Analyzes PDF plans using GPT-4o vision to generate comprehensive scope documents for plastering, insulation, ceiling, and cornices, with editable markdown output.
- **Interactive Scope Builder**: 
  - Quote groups: Framing/Battens, Insulation, Plastering (with Labour Hanging + Labour Trowelling)
  - Branching checkbox tree with decision/choice/option nodes
  - Example flow: "External ceilings" → WR/VILLA → "Tearaway to perimeter"
  - AI-generated scope text from selections
  - Admin UI at /scope-builder for configuring branching trees
  - ScopeBuilderWizard component for quote creation flow
- **Job Budgets**: Labor, materials, overhead, and contingency budgeting with budget vs. actual tracking.
- **Parameters/Formulas System**: Reusable calculation formulas for materials, labor, equipment, and overhead, sourcing from takeoffs or manual entry.
- **Purchase Orders & Work Orders**: Creation and management with status workflows, linking to jobs and takeoffs/employees.
- **Business Costing**: Employee cost calculator (base wage + on-costs), business overhead tracker, charge-out rate calculator, per-employee cost breakdown.
- **Role-Based Dashboards**: Four specialized dashboard views for different user types:
  - **Field Worker**: 38-hour weekly tracking with compliance alerts, monthly rolling average, time clock integration
  - **Project Manager**: Active jobs overview, job status breakdown, budget summaries
  - **Admin**: Pending timesheets, pending bills, invoice activity, payroll export
  - **Director**: Comprehensive overview combining all dashboard data with KPIs
- **View As Role**: Directors can switch between role views (Director, Admin, Project Manager, Field Worker) to see what employees see. Uses React context with localStorage persistence.
- **Weekly Hours Compliance**: Automatic tracking of 38-hour weekly minimums with rolling 4-week average calculation and notification system for under-hours alerts.
- **SWMS (Safe Work Method Statement)**: 
  - Admin template management for different task types (plastering, ceilings, insulation, cornices)
  - Templates include hazards, risk levels, control measures, and required PPE
  - Clock-in workflow integration - workers must sign SWMS before clocking into a job
  - Canvas-based signature capture with touch/mouse support
  - GPS location and IP address captured for audit trail
  - One document per job/task type combination (signatures accumulate on same document)
  - Routes: /swms-templates (admin), integrated dialog in /time-clock
- **Productivity Features**: Advanced filtering, dashboard quick actions, favorited jobs, email notifications, due date reminders, two-way Xero payment sync, document attachment, CSV/PDF export.

### Three-Portal System (JobTread-Style)
- **Internal Ops App**: Full staff access to all features
- **Client Portal** (`/client-portal`): External clients view job milestones, approve/reject change orders, view/download invoice PDFs
- **Vendor Portal** (`/vendor-portal`): External vendors/subcontractors view assigned jobs, work orders, POs, submit bills, upload compliance docs, view/download remittance PDFs

### Vendor Payments & Remittances
- **Vendor Payments Page** (`/vendor-payments`): Record payments to vendors, allocate to bills, post/void payments
- **Payment Allocations**: Link payments to specific vendor bills with amount tracking
- **Remittance PDF Generation**: Auto-generate remittance PDFs upon payment posting, stored in object storage
- **Remittance Email Sending**: Send remittance emails with PDF attachments to vendors via Microsoft Graph API (POST /api/vendor-payments/:paymentId/remittances/send-email)
- **Remittance Tracking**: Track sent status (sentAt, sentVia, recipientEmail) in vendorRemittances table
- **Remittance Downloads**: Vendors can download remittance PDFs via signed URLs in the Vendor Portal

### Job Messaging System
- **Channel-Based Messaging**: Three channels per job - Internal (team only), Client (visible to client), Vendor (visible to vendors)
- **Job-Scoped Threads**: All messages tied to specific jobs for context
- **Real-Time Updates**: Auto-refresh for new messages
- **Role-Based Access**: Staff see all channels, clients/vendors see only their channel

### Financial Governance
- **Budget Lock Mechanism**: Budgets must be in "locked" status before job can go Active
- **Cost Allocation Gate**: Vendor bills cannot be approved unless ALL line items are mapped to:
  - Budget items (from a locked budget), OR
  - Change order items (from an approved change order)
- **Versioned Estimates**: Multiple estimate versions per job, with accepted estimates becoming immutable contracts
- **Change Order Workflow**: draft → submitted → approved/rejected with client portal approval

### New Data Models (34+ Tables)
- **Phase 1**: contacts, portalUsers, jobMembers, estimates, estimateItems, contracts, fileAttachments, jobMessages
- **Phase 2**: budgets, budgetItems, changeOrders, changeOrderItems, taskTemplates, tasks, scheduleMilestones, approvals
- **Phase 3**: vendorUsers, jobVendorAccess, workOrders, purchaseOrders, poItems, vendorBills, vendorBillItems, vendorComplianceDocs
- **Phase 4**: vendorPayments, vendorPaymentAllocations, vendorRemittances, invoices, invoiceItems, payments

## External Dependencies

### APIs and Services
- **Microsoft Graph API**: For Outlook email integration (via Replit Connector).
- **OpenAI API**: For AI invoice data extraction and document analysis.
- **JobTread API**: For project management and syncing approved bills.
- **Xero API**: For accounting integration and syncing approved bills and sales invoices.
- **PostgreSQL**: Relational database for all system data.
- **Replit Object Storage**: For storing PDF attachments securely.

### Required Environment Variables
- `DATABASE_URL`
- `AI_INTEGRATIONS_OPENAI_API_KEY`
- `AI_INTEGRATIONS_OPENAI_BASE_URL`
- `REPLIT_CONNECTORS_HOSTNAME`
- `JOBTREAD_GRANT_KEY` (optional)
- `XERO_CLIENT_ID` (optional)
- `XERO_CLIENT_SECRET` (optional)

### Key NPM Packages
- `@microsoft/microsoft-graph-client`
- `drizzle-orm`, `drizzle-kit`
- `openai`
- `express`
- `zod`
- `@tanstack/react-query`
- `react-day-picker`, `date-fns`