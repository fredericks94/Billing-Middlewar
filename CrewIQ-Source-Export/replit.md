# CrewIQ - Smart Construction Platform

## Overview

CrewIQ is an AI-powered smart construction management platform designed to automate administrative tasks, enhance data accuracy, and provide comprehensive financial and project oversight for construction operations. Key capabilities include automated vendor invoice processing, AI-driven data extraction, and seamless synchronization of approved bills to Xero. The platform also features GPS time tracking, advanced job management with digital takeoffs, AI-generated Scope of Works, robust job budgeting and business costing, and an AI-powered universal data import system. The vision is to streamline construction workflows, improve efficiency, and offer robust tools for project and financial control.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### UI/UX
- **Frontend**: React with TypeScript, utilizing shadcn/ui, Radix UI, and Tailwind CSS for UI components.
- **Design System**: Material Design influenced by Carbon Design, supporting both light and dark themes.
- **Navigation**: A sidebar organized into 10 top-level collapsible modules with role-based access control.
- **Three-Portal System**: Internal Operations App, Client Portal, and Vendor Portal for tailored user experiences.

### Technical Implementation
- **Backend**: Node.js with Express, written in TypeScript (ESM modules), exposing a RESTful JSON API.
- **Database**: PostgreSQL, managed with Drizzle ORM.
- **Storage**: Replit Object Storage for PDF attachments.
- **Real-Time Syncing**: WebSocket server for live updates across various modules (e.g., timesheets, jobs, invoices), with automatic React Query cache invalidation and fallback polling.
- **AI Integration**: Leverages OpenAI for invoice data extraction, column mapping, scope analysis, and an AI-powered import system, using Zod for JSON schema validation.
- **AI Scope Analysis Output**: Hierarchical cost group structure (not room-based):
  - `costGroupPath`: Semicolon-delimited hierarchy (e.g., "Plaster Price; Labour; Hangers")
  - `costCode`: Reference codes (550 Labour – Hanging, 510 Compounds, 520 Plasterboard Materials, etc.)
  - `costType`: Enum values (Labor, Materials, Delivery)
  - AI outputs only leaf items; rollup group rows are generated via post-processing
  - Uses specific product names (e.g., "Gyprock Plus Plasterboard 10mm RE", "Bradford Gold Wall Batts R2.5")
- **Plan Type Detection**: AI now identifies drawing types (PROPOSED vs EXISTING/DEMOLITION):
  - Only extracts measurements from PROPOSED/NEW WORK drawings
  - Skips EXISTING, DEMOLITION, AS-BUILT, and survey drawings
  - Reports page types in `projectModel.pages[].planType` field
  - Prevents double-counting rooms that appear on multiple plan types
- **50-Page Batch Processing**: Supports up to 50 pages per PDF with batch processing (5 pages per batch, 150 DPI), includes per-batch success/failure tracking
- **Automated Email Sync**: Processes unread emails from an "invoices" folder every 30 minutes, using AI for data extraction with a high confidence threshold for auto-approval.
- **AI-Powered Data Import**: A universal import wizard allowing drag-and-drop CSV/spreadsheet uploads, AI-driven column mapping, data preview with validation, and smart matching to prevent duplicates across various entity types (Jobs, Customers, Vendors, Employees, Timesheets).
- **Invoice Processing**: AI-powered data extraction, human review queue, audit logging, approval/rejection workflows, duplicate detection, and split invoice functionality.
- **Bill-to-Budget Allocations**: When bills are approved with a job assigned, they auto-create job file entries (category: 'bills'). Line items can be allocated to budget items via the `processedEmailAllocations` junction table. Budget actualCost is automatically recalculated from approved bill allocations using the `recalculateBudgetActuals` helper.
- **GPS Time Tracking**: Mobile-optimized time clock with GPS, timesheets, approval workflows, payroll export, and separate travel time/mileage tracking with automatic geocoding of job addresses.
- **Job Management**: Features include detailed job pages, financial dashboards, digital takeoffs with on-screen measurement tools, and AI Scope of Works generation (using GPT-4o vision for plastering, insulation, ceiling, and cornices).
- **Linked Estimating Pipeline**: Single source of truth architecture where scope items flow through the entire estimating process:
  - **Plans → AI Analysis**: POST /api/jobs/:jobId/analyze-plans uses GPT-4o Vision to generate structured scope items from uploaded construction plans
  - **Scope Items → Takeoff**: AI-identified scope items appear as pre-defined measurement prompts with AI quantities displayed alongside manual takeoff quantities for variance tracking
  - **Takeoff → Validation**: Link measurements to scope items, validate quantities, finish takeoff to lock values
  - **Scope Items → Budget**: Import validated scope items to budget (POST /api/jobs/:jobId/scope-items/import-to-budget), budget items reference scope items directly via scopeItemId
  - **Scope Items → Scope of Works**: Auto-generate professional scope documents (POST /api/jobs/:jobId/generate-scope-of-works) with AI-enhanced text from scope item descriptions
  - **Budget → Quote**: Create quotes directly from budget totals + scope text (POST /api/jobs/:jobId/create-quote-from-budget)
  - Database: scopeItems table with aiQuantity, validatedQuantity, finalQuantity, status (proposed/in_takeoff/validated/budgeted/locked), hierarchical parentId
  - **Repeating Groups**: Group identical rooms/units together (e.g., 10 identical apartments) with a multiplier. Quantities are automatically multiplied (repeatCount) when importing to budget. API: POST/PATCH/DELETE /api/jobs/:jobId/scope-items/repeat-group
  - Zero double entry: data entered once flows through the entire pipeline without re-typing
- **Natural Language Plan Chat**: AI-powered chat interface for asking questions about construction plans. Uses OpenAI to answer questions about scope items, measurements, and room details. API: POST /api/jobs/:jobId/plan-chat
- **Interactive Scope Builder**: A configurable, branching checkbox tree for creating detailed quotes, with AI-generated scope text based on selections.
- **Job Budgets**: Comprehensive budgeting with Excel-like spreadsheet interface. Features include:
  - Editable budget-level margin % (default 30%) with per-item override
  - Pricing calculations: Unit Price = Unit Cost / (1 - Margin%), Extended Price, Profit
  - Labor rate integration: Auto-populates unit cost from charge-out rates when category is "labor"
  - Inline editing of Qty, Unit Cost, and Margin % with automatic recalculation
  - Table columns: Description, Category, Qty, Unit Cost, Unit Price, Ext. Cost, Ext. Price, Profit, Margin %
  - Push-to-catalog uses effective margin pricing (not hardcoded)
  - Live labor actuals calculated from approved timesheets and integration with materials catalog.
- **Financial Governance**: Budget lock mechanism, cost allocation gates ensuring all line items are mapped to budget or change orders, versioned estimates, and a change order workflow with client portal approval. Xero P&L reports can be imported and snapshotted.
- **Vendor Payments**: Management of vendor payments, allocation to bills, automatic remittance PDF generation, and email sending via Microsoft Graph API.
- **Job Messaging System**: Channel-based messaging (Internal, Client, Vendor) per job, providing real-time updates and role-based access.
- **Employee Management**: Includes weekly hours compliance tracking with notifications, and an SWMS (Safe Work Method Statement) system requiring sign-off before clock-in, capturing signatures, GPS, and IP for audit.
- **Role-Based Dashboards**: Tailored dashboards for Field Workers, Project Managers, Admins, and Directors, with a "View As Role" feature for Directors.

### Key Design Patterns
- **Shared Types**: Zod schemas for database and API validation.
- **Component Structure**: Feature-based organization for React components.

## External Dependencies

### APIs and Services
- **Microsoft Graph API**: For Outlook email integration and sending vendor remittance emails.
- **OpenAI API**: For AI invoice data extraction, document analysis, and AI-powered data import.
- **Xero API**: For accounting integration, syncing approved bills, and importing P&L reports.
- **Replit Object Storage**: For secure storage of PDF attachments.
- **Nominatim API**: For forward geocoding of job site addresses.

### Environment Variables
- `DATABASE_URL`
- `AI_INTEGRATIONS_OPENAI_API_KEY`
- `AI_INTEGRATIONS_OPENAI_BASE_URL`
- `REPLIT_CONNECTORS_HOSTNAME`
- `XERO_CLIENT_ID`
- `XERO_CLIENT_SECRET`