# Design Guidelines: CrewIQ - Premium Construction Platform

## Design Approach

**Brand:** CrewIQ - Smart Construction Platform
**Design System:** Premium Dark Mode Optimized with Neon Accents
**Rationale:** Billion-dollar quality interface combining modern glassmorphism, neon glow effects, and construction-industry appropriate aesthetics. Dark mode first, with the navy sidebar as the signature element.

## Core Brand Colors

### Primary Teal
**Hex:** #00D9A5
**HSL:** 166 100% 43%
**RGB:** 0, 217, 165
**Usage:** Primary buttons, active states, neon glows, accent elements, links, success indicators

### Dark Navy Sidebar
**Hex:** #172554
**HSL:** 226 57% 21%
**RGB:** 23, 37, 84
**Usage:** Sidebar background, navigation, premium dark surfaces

### Supporting Colors
**Navy Blue:** #1e3a5f (darker panels)
**Teal Light:** #33E9B8 (hover states, highlights)
**Teal Dark:** #00B88A (pressed states)
**Deep Space:** #0f172a (deepest backgrounds)

## Premium Color Palette

### Backgrounds
**Background:** #ffffff (light) / #0f172a (dark - deep space)
**Card:** #ffffff (light) / #1e293b (dark - elevated surface)
**Muted:** #f8fafc (light) / #334155 (dark - subtle elevation)
**Sidebar:** #172554 (dark navy - signature color)

### Status Colors
**Success:** #22c55e (Green) - construction safety
**Warning:** #f59e0b (Amber) - caution indicators
**Destructive:** #ef4444 (Red) - errors, dangers
**Info:** #3b82f6 (Blue) - informational

## Premium Design Patterns

### Glassmorphism Panels
```tsx
<div className="glass-panel">
  {/* Translucent panel with backdrop blur */}
</div>

<div className="glass-panel-dark">
  {/* Darker variant for overlays */}
</div>
```

### Neon Glow Effects
```tsx
<button className="neon-glow">Primary Action</button>
<div className="neon-border">Highlighted Element</div>
<span className="neon-text">Glowing Text</span>
```

### Gradient Backgrounds
```tsx
<div className="gradient-teal-navy">
  {/* Subtle teal to navy gradient */}
</div>

<div className="gradient-premium">
  {/* Premium multi-stop gradient */}
</div>

<div className="gradient-radial">
  {/* Radial gradient with teal center */}
</div>
```

### Premium Cards
```tsx
<div className="premium-card">
  {/* Card with subtle glow on hover */}
</div>

<div className="premium-card-elevated">
  {/* Elevated card with stronger presence */}
</div>
```

## UI Component Patterns

### Page Layout
```tsx
<div className="jt-page">
  <div className="jt-page-header">
    <h1 className="jt-page-title">Page Title</h1>
    <div className="flex items-center gap-2">
      {/* Action buttons with neon-glow */}
    </div>
  </div>
  <div className="jt-toolbar">
    {/* Filters, search, bulk actions */}
  </div>
  <div className="jt-page-content">
    {/* Main content with glass-panel cards */}
  </div>
</div>
```

### Premium Buttons
```tsx
{/* Primary with neon glow */}
<Button className="neon-glow">Create Job</Button>

{/* Secondary with subtle animation */}
<Button variant="secondary" className="btn-premium">Export</Button>

{/* Ghost with hover glow */}
<Button variant="ghost" className="hover-glow">Settings</Button>
```

### Status Badges
```tsx
<span className="jt-badge jt-badge-success">Approved</span>
<span className="jt-badge jt-badge-warning">Pending</span>
<span className="jt-badge jt-badge-error">Rejected</span>
<span className="jt-badge jt-badge-info">In Progress</span>
<span className="jt-badge jt-badge-teal">Active</span>
```

### Filter Pills with Glow
```tsx
<button className="jt-filter-pill active">All</button>
<button className="jt-filter-pill">Active</button>
<button className="jt-filter-pill">Completed</button>
```

## Typography System

**Font Family:** Inter, system fonts fallback
**Mono:** JetBrains Mono (for data, codes)

**Hierarchy:**
- Page Headers: text-xl font-bold (premium weight)
- Section Headers: text-xs font-semibold uppercase tracking-wider text-primary
- Table Headers: text-xs font-medium uppercase tracking-wider text-muted-foreground
- Body Text: text-sm font-normal
- Metadata: text-xs text-muted-foreground
- Accent Text: text-primary (teal glow in dark mode)

## Spacing Scale

- Page padding: px-4 py-3 (compact) / px-6 py-4 (comfortable)
- Section margins: border-t py-4
- Card padding: p-4 (standard) / p-6 (spacious)
- Table cell padding: px-3 py-2 (standard) / px-3 py-1.5 (compact)
- Gap between elements: gap-2 (tight) / gap-4 (standard) / gap-6 (spacious)

## Component Guidelines

### Buttons
- Primary actions: Use shadcn Button with neon-glow class
- Secondary actions: Use Button with secondary variant + btn-premium
- Icon buttons: Use Button with size="icon" and variant="ghost"
- Destructive: Use destructive variant with subtle red glow

### Cards
- Use glass-panel for overlay cards in dark mode
- Use premium-card for elevated content
- Keep borders subtle with border-border/50
- Add hover-glow for interactive cards

### Dialogs/Drawers
- Use Sheet for side panels with glass-panel styling
- Use Dialog for confirmations with premium-card styling
- Add subtle backdrop blur for overlays

### Tables
- Use jt-table with subtle row hover states
- Add neon-border to selected rows
- Keep compact (36-40px row height)

## Responsive Design

- Mobile: Full-width with horizontal scroll for tables
- Tablet (md): 2-column grids, collapsible sidebar
- Desktop (lg+): Full sidebar, multi-column layouts

## Animation Guidelines

### Subtle Transitions
- Use 200ms ease-out for color transitions
- Use 300ms for transform animations
- Stagger animations with 50ms delay increments

### Glow Animations
```tsx
{/* Pulsing glow for attention */}
<div className="neon-pulse">Notification</div>

{/* Shimmer effect for loading */}
<div className="shimmer">Loading...</div>
```

## Key Design Principles

1. **Premium Dark Mode:** Deep navy backgrounds with teal accents
2. **Neon Glows:** Subtle teal glows on primary interactive elements
3. **Glassmorphism:** Translucent panels with backdrop blur
4. **Construction Appropriate:** Professional, data-dense, efficient
5. **Consistent Spacing:** Use the spacing scale consistently
6. **Subtle Animations:** Enhance UX without distraction
7. **Accessibility:** Maintain contrast ratios, focus states with glow

## CSS Class Reference

### Glow Classes
- `.neon-glow` - Teal box-shadow glow
- `.neon-border` - Teal border with glow
- `.neon-text` - Teal text with subtle glow
- `.neon-pulse` - Animated pulsing glow
- `.hover-glow` - Glow appears on hover

### Glass Classes
- `.glass-panel` - Translucent panel with blur
- `.glass-panel-dark` - Darker variant
- `.glass-card` - Glass effect on cards

### Gradient Classes
- `.gradient-teal-navy` - Horizontal teal to navy
- `.gradient-premium` - Multi-stop premium gradient
- `.gradient-radial` - Radial from center
- `.gradient-hero` - Full-screen hero gradient

### Premium Classes
- `.premium-card` - Card with hover glow
- `.premium-card-elevated` - Elevated variant
- `.btn-premium` - Enhanced button styling
- `.shadow-premium` - Multi-layer premium shadow
