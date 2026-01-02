# Design Guidelines: CrewIQ - JobTread Style

## Design Approach

**Brand:** CrewIQ - Smart Construction Platform
**Selected System:** JobTread-inspired clean, professional interface
**Rationale:** Clean, data-dense interface optimized for construction management workflows. Prioritizes usability, readability, and efficient data presentation.

## Core Color Palette

### Primary Colors
**Primary Orange:** #ff5600
- HSL: 21 100% 50%
- Usage: Primary buttons, active states, brand accents, links
- JobTread's signature color

**Dark Slate Sidebar:** #2d3748
- HSL: 220 18% 20%
- Usage: Sidebar background, navigation

### Background Colors
**Background:** #ffffff (light mode) / #1e2433 (dark mode)
**Card:** #ffffff (light mode) / #252d3d (dark mode)
**Muted:** #f7fafc (light mode) / #2d3748 (dark mode)

### Status Colors
**Success:** #22c55e (Green)
**Warning:** #f59e0b (Amber)
**Destructive:** #ef4444 (Red)
**Info:** #3b82f6 (Blue)

## JobTread UI Patterns

### Page Layout
```tsx
<div className="jt-page">
  <div className="jt-page-header">
    <h1 className="jt-page-title">Page Title</h1>
    <div className="flex items-center gap-2">
      {/* Action buttons */}
    </div>
  </div>
  <div className="jt-toolbar">
    {/* Filters, search, bulk actions */}
  </div>
  <div className="jt-page-content">
    {/* Main content */}
  </div>
</div>
```

### Tables
Use compact, dense tables with subtle row hover states:
```tsx
<table className="jt-table">
  <thead>
    <tr>
      <th>Column</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Data</td>
    </tr>
  </tbody>
</table>
```

For even more compact tables, add `jt-table-compact`.

### Status Badges
```tsx
<span className="jt-badge jt-badge-success">Approved</span>
<span className="jt-badge jt-badge-warning">Pending</span>
<span className="jt-badge jt-badge-error">Rejected</span>
<span className="jt-badge jt-badge-info">In Progress</span>
<span className="jt-badge jt-badge-neutral">Draft</span>
```

### Filter Pills
```tsx
<button className="jt-filter-pill active">All</button>
<button className="jt-filter-pill">Active</button>
<button className="jt-filter-pill">Completed</button>
```

### Section Headers
```tsx
<h2 className="jt-section-header">Section Title</h2>
<div className="jt-widget-header">
  <span>Widget Title</span>
  <button className="jt-view-all">View All</button>
</div>
```

## Typography System

**Font Family:** Inter, system fonts fallback

**Hierarchy:**
- Page Headers: text-lg font-semibold
- Section Headers: text-xs font-semibold uppercase tracking-wider text-primary
- Table Headers: text-xs font-medium uppercase tracking-wider text-muted-foreground
- Body Text: text-sm
- Metadata: text-xs text-muted-foreground

## Spacing

- Page padding: px-4 py-3
- Section margins: border-t py-4
- Card padding: p-4
- Table cell padding: px-3 py-2 (standard) / px-3 py-1.5 (compact)
- Gap between elements: gap-2 to gap-4

## Component Usage

### Buttons
- Primary actions: Use shadcn Button with default variant
- Secondary actions: Use Button with secondary variant
- Icon buttons: Use Button with size="icon" and variant="ghost"
- Toolbar buttons: Use smaller buttons with text and icons

### Cards
- Minimal use - prefer flat layouts
- When used, keep borders subtle
- Use for grouping related stat cards or forms

### Dialogs/Drawers
- Use Sheet for side panels (job details, bulk edit)
- Use Dialog for confirmations and quick forms
- Keep content compact and focused

## Responsive Design

- Mobile: Full-width tables with horizontal scroll
- Tablet (md): 2-column stat grids
- Desktop (lg+): Full toolbar visibility, wider sidebar

## Key Principles

1. **Data Density:** Show more information per screen
2. **Clean Backgrounds:** White/light backgrounds with subtle borders
3. **Compact Tables:** 36-40px row height for data tables
4. **Inline Actions:** Action buttons inline or on hover
5. **Orange Accents:** Use primary orange sparingly for emphasis
6. **Consistent Spacing:** Use the spacing scale consistently
