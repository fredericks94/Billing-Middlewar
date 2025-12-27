# Design Guidelines: DPS Plastering - Invoice Processing System

## Design Approach

**Brand:** DPS Plastering (www.dpsplastering.com.au)
**Selected System:** Material Design with DPS Plastering brand colors
**Rationale:** Enterprise invoice processing application requiring efficient review workflows, clear information hierarchy, and confident decision-making interfaces.

## Brand Colors

**Primary Color:** Teal/Cyan (#0078A8) - HSL: 197 100% 33%
**Accent Color:** Bright Blue (#3388FF) - HSL: 215 100% 60%
**Theme:** Supports both light (white) and dark (black) mode toggle

## Core Principles

1. **Data-First Transparency:** Surface confidence scores, risk flags, and AI reasoning prominently
2. **Actionable Clarity:** Every element guides toward approve/reject decisions
3. **Audit Trail Visibility:** Complete traceability at a glance
4. **Density Control:** Dense data tables with breathing room for critical review cards
5. **Brand Consistency:** Teal primary color throughout, matching DPS Plastering website

---

## Typography System

**Font Family:** 
- Primary: Inter (matching DPS Plastering website)
- Monospace: JetBrains Mono (for IDs, amounts, dates)

**Hierarchy:**
- Page Titles: text-2xl font-semibold
- Section Headers: text-lg font-medium
- Data Labels: text-sm font-medium uppercase tracking-wide
- Body Text: text-base
- Table Content: text-sm
- Metadata/Timestamps: text-xs
- Financial Amounts: text-lg font-semibold (monospace)
- Confidence Scores: text-base font-bold

---

## Layout System

**Spacing Primitives:** Use Tailwind units of 2, 4, 6, and 8 consistently
- Component padding: p-6
- Card spacing: gap-6
- Section margins: mb-8
- Tight groupings: gap-2
- Table cell padding: px-4 py-3

**Grid Structure:**
- Main container: max-w-7xl mx-auto px-6
- Dashboard layout: 2-column grid on lg+, single column mobile
- Cards: Flexible grid with min-w-[320px]

---

## Component Library

### Navigation
**Top Navigation Bar:**
- Fixed header with logo left, system status indicators right
- Height: h-16
- Navigation links: inline horizontal with px-4 spacing
- User profile dropdown: right-aligned

**Sidebar (Optional Secondary Nav):**
- Fixed left sidebar: w-64
- Items: py-3 px-4 with icon + label
- Active state: Distinct border-left treatment

### Dashboard Cards

**Invoice Review Card (Primary Component):**
```
Structure:
- Header: Vendor name + confidence badge (right-aligned)
- 3-column info grid: Invoice #, Date, Total (monospace)
- Job match section with match_reason
- Line items table (condensed)
- Risk flags: Inline tag chips
- Footer: AI summary (text-sm italic) + action buttons

Layout: p-6, rounded-lg border, hover:shadow-lg transition
```

**Confidence Badge:**
- High (≥80%): Prominent visual treatment
- Medium (60-79%): Cautionary treatment  
- Low (<60%): Warning treatment
- Display: Percentage with descriptive label

**Risk Flag Chips:**
- Inline flex-wrap gap-2
- Individual flags: px-3 py-1 rounded-full text-xs font-medium
- Icons from Heroicons (exclamation-triangle for warnings)

### Data Tables

**Audit Log Table:**
- Full-width with horizontal scroll on mobile
- Sticky header row
- Columns: Timestamp (w-48), Event Type (w-40), Status (w-32), Details (flex-1), Actions (w-24)
- Row height: py-3
- Alternating row treatment for scannability
- Expandable rows for full payload JSON

**Table Typography:**
- Headers: text-xs font-semibold uppercase
- Cell content: text-sm
- Timestamps: font-mono text-xs
- Status badges: Inline with text-xs

### Forms & Inputs

**Review Actions:**
- Button group: flex gap-3
- Primary action: px-6 py-2.5 rounded-md font-medium
- Secondary action: px-6 py-2.5 rounded-md font-medium (outlined style)
- Destructive action: Similar sizing with distinct treatment

**Filter Controls:**
- Compact horizontal layout: flex gap-4
- Dropdowns: h-10 px-3 rounded-md
- Date pickers: Similar sizing
- Search: w-64 with icon prefix

### Status Indicators

**Processing Status:**
- Visual indicator types: Success, Warning, Error, Processing
- Icon + text combinations from Heroicons
- Size: 20x20 icons with text-sm label

**System Health:**
- Top-right dashboard widget
- Compact metrics: API status, last sync time, queue depth
- Traffic light system for quick health check

### Data Visualization

**Confidence Score Display:**
- Progress bar or radial indicator
- Numerical percentage prominent
- Visual threshold markers (80% line)

**Amount Display:**
- Always right-aligned in tables
- Monospace font
- Thousand separators
- Currency prefix (AUD)

---

## Page Layouts

### Dashboard Home
```
Layout:
1. Stats Overview: 4-column grid (Total Processed, Pending Review, Auto-Approved, Flagged)
2. Recent Activity Feed: 2-column grid (Pending Reviews | Audit Stream)
3. Quick Actions: Centered action cards
```

### Invoice Review Queue
```
Layout:
1. Filter bar: Horizontal with search, status dropdown, date range
2. Card grid: 2-column on lg+, single on mobile
3. Pagination: Bottom-center
```

### Audit Log
```
Layout:
1. Filter controls: Top horizontal bar
2. Full-width data table with sticky header
3. Export actions: Top-right
```

### System Settings
```
Layout:
1. 2-column: Settings nav sidebar (w-56) + content area
2. Settings forms: max-w-2xl with clear section breaks
```

---

## Responsive Breakpoints

- Mobile: Single column, stacked cards, collapsible tables
- Tablet (md): 2-column grids, horizontal nav
- Desktop (lg+): Full layout with sidebars, 3-4 column grids

---

## Icons

**Library:** Heroicons (CDN)
**Usage:**
- Navigation: 24x24 outline icons
- Table actions: 20x20 outline
- Status indicators: 16x16 solid
- Form inputs: 20x20 outline (prefix/suffix)

**Key Icons:**
- document-text (invoices)
- check-circle (approved)
- exclamation-triangle (warnings)
- clock (pending)
- eye (review)
- download (export)

---

## Animations

**Minimal Motion:**
- Card hover: shadow-lg transition-shadow duration-200
- Button hover: Standard transform/opacity
- Page transitions: None (instant)
- Loading states: Simple spinner, no skeleton screens

---

## Accessibility

- All interactive elements: min-h-[44px] touch targets
- Form labels: Always visible, not placeholder-dependent
- Keyboard navigation: Full support with visible focus states
- ARIA labels: All icon-only buttons
- Table headers: Properly associated with data cells