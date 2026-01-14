# CrewIQ - Smart Construction Platform

## Overview

This project is CrewIQ, a smart construction management platform powered by AI. Its primary purpose is to automate the processing of vendor invoices received via email, extract key data using AI, and sync approved bills to **Xero** (accounting). The system also includes modules for GPS Time Tracking (including travel), enhanced Job Management with digital takeoffs and AI Scope of Works generation, Job Budgeting, Business Costing, and AI-powered data import. The core ambition is to streamline administrative tasks, improve data accuracy, and provide comprehensive financial and project oversight for construction operations.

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
- **AI Integration**: Uses OpenAI via Replit AI Integrations for invoice data extraction, column mapping, and scope analysis, with Zod for JSON schema validation of AI responses.

### AI-Powered Data Import System
The platform includes a universal AI-powered import system accessible from entity pages (Jobs, Vendors, Employees, Timesheets):

**Import Wizard Flow:**
1. **Upload**: Drag & drop or select CSV/spreadsheet files
2. **AI Mapping**: AI analyzes column headers and sample values to suggest field mappings with confidence scores
3. **Preview**: Review mapped data with validation status (valid/matched existing/errors)
4. **Execute**: Import records with detailed results showing created/skipped/error counts

**Supported Entity Types:**
- **Jobs**: name, number, address, status, customerName, startDate, endDate
- **Customers**: name, email, phone, address, company
- **Vendors**: name, email, phone, address, abn
- **Employees**: name, email, phone, role, hourlyRate, startDate
- **Timesheets**: employeeName/employeeId, jobName/jobId, date, startTime, endTime, hours

**Smart Matching:**
- Automatically detects duplicates by matching on key fields (email, ABN, job number)
- Shows match confidence and reason before import
- Option to skip already-existing records

**API Endpoints:**
- POST /api/imports - Create import session with CSV file
- POST /api/imports/:id/analyze - Run AI column classification
- PATCH /api/imports/:id/mappings - Update column mappings
- POST /api/imports/:id/preview - Generate validation preview
- POST /api/imports/:id/execute - Execute the import

### Key Design Patterns
- **Shared Types**: Zod schemas for database and API validation.
- **Component Structure**: Feature-based organization for React components.

### Navigation Structure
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
- **GPS Time Tracking**: Employee management, mobile-optimized time clock with GPS, timesheets, approval workflow, payroll export, separate travel time/mileage tracking with GPS distance calculation, automatic geocoding of job addresses.
- **Job Site Geocoding**:
  - Forward geocoding using Nominatim API with 1-hour caching
  - Automatic geocoding when creating new local jobs with addresses
  - Manual "Set from Address" button in GPS modal for jobs missing coordinates
  - API endpoints: POST /api/geocode/forward (forward geocode), POST /api/jobs/:jobId/geocode (geocode job address)
- **Live Timesheets Dashboard**: 
  - Real-time view of who's currently clocked on with automatic polling every 30 seconds
  - Shows: date, employee name with avatar, start/end times, hours worked, rate, job, location, job number, task type, and notes
  - Entries grouped by day (Today, Yesterday, date)
  - Active employees highlighted with green styling and "Active" badge
  - Summary bar showing total entries, total hours, and active count
  - Two-tab interface: "Entries" (live view) and "Weekly" (approval workflow)
  - API endpoint: GET /api/timesheets/live returns enriched data from last 7 days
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
- **Labor Actuals Sync**:
  - Live labor actuals calculated from approved timesheets (hours × employee hourly rate)
  - API endpoints: GET /api/jobs/:jobId/labor-actuals (fetch actuals), POST /api/jobs/:jobId/sync-labor-to-budget (sync to budget)
  - Task-based distribution: syncs costs to matching budget items by task name (battens, hanging, trowelling, etc.)
  - Creates new labor budget items per task if no matching item exists
  - Uses database transactions for atomic updates
  - UI in job Budget tab "Actuals" section with employee/task breakdowns and "Sync to Budget" button
- **Budget Catalog Integration**: 
  - "Add from Catalog" button opens searchable dialog to add items from materials catalog to budget
  - "Save to Catalog" checkbox in add item dialog saves the item to master catalog for reuse
  - "Push to Catalog" button on item rows allows saving existing budget items to catalog
  - Automatic category and unit mapping between budget categories and catalog categories
  - API endpoints: GET/POST /api/materials (catalog), POST /api/budgets/:id/items (budget items)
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

### Three-Portal System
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
- **Xero P&L Import**: Import Profit & Loss reports from Xero with Australian FY support (July-June)
  - Snapshots stored in `xeroProfitLossSnapshots` table with totalRevenue, totalExpenses, grossProfit, netProfit, operatingExpenses
  - API endpoints: POST /api/xero/profit-loss/import, GET /api/xero/profit-loss/latest, GET /api/xero/profit-loss/history
  - Raw report data stored in jsonb for detailed analysis

### New Data Models (34+ Tables)
- **Phase 1**: contacts, portalUsers, jobMembers, estimates, estimateItems, contracts, fileAttachments, jobMessages
- **Phase 2**: budgets, budgetItems, changeOrders, changeOrderItems, taskTemplates, tasks, scheduleMilestones, approvals
- **Phase 3**: vendorUsers, jobVendorAccess, workOrders, purchaseOrders, poItems, vendorBills, vendorBillItems, vendorComplianceDocs
- **Phase 4**: vendorPayments, vendorPaymentAllocations, vendorRemittances, invoices, invoiceItems, payments

## External Dependencies

### APIs and Services
- **Microsoft Graph API**: For Outlook email integration (via Replit Connector).
- **OpenAI API**: For AI invoice data extraction, document analysis, and AI-powered data import.
- **Xero API**: For accounting integration and syncing approved bills and sales invoices.
- **PostgreSQL**: Relational database for all system data.
- **Replit Object Storage**: For storing PDF attachments securely.

### Required Environment Variables
- `DATABASE_URL`
- `AI_INTEGRATIONS_OPENAI_API_KEY`
- `AI_INTEGRATIONS_OPENAI_BASE_URL`
- `REPLIT_CONNECTORS_HOSTNAME`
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