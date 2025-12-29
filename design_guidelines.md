# Design Guidelines: JobTread-Style Invoice Processing System

## Design Approach

**Brand:** DPS Plastering (www.dpsplastering.com.au)
**Selected System:** JobTread-inspired design system
**Rationale:** Match the JobTread application interface for familiarity and consistency with the project management tool.

## Core Color Palette

**Primary Color:** Orange/Coral (#E26B3C) - HSL: 17 80% 55%
**Accent Color:** Teal (#2BA3A3) - HSL: 187 70% 42%
**Sidebar:** Dark Charcoal (#2D3748) - HSL: 220 15% 20%

## Theme Configuration

### Light Mode
- Background: White (#FFFFFF)
- Foreground: Dark gray (#1A202C)
- Cards: White with subtle borders
- Sidebar: Dark charcoal with white text

### Dark Mode
- Background: Dark (#141A21)
- Foreground: Light gray (#F5F5F5)
- Cards: Slightly elevated dark surfaces
- Sidebar: Darker charcoal

## Typography System

**Font Family:** Inter, system fonts fallback

**Hierarchy:**
- Page Headers: text-xl font-semibold
- Section Headers: text-sm font-semibold uppercase tracking-wide text-primary
- Card Titles: text-sm font-medium
- Body Text: text-sm
- Table Headers: text-xs font-medium uppercase tracking-wide text-muted-foreground
- Metadata: text-xs text-muted-foreground

## Layout Components

### Sidebar (JobTread Style)
- Dark background (--sidebar: 220 15% 20%)
- White/light gray text
- Orange accent bar on left of active item (w-1 bg-primary rounded-r)
- Logo with app name at top
- Footer with Profile, Help, Collapse options
- No group labels visible (clean list)

### Page Headers
- "HOME" breadcrumb link in primary color
- Company/page name as main heading
- Horizontal dividers between sections

### Section Headers
- Uppercase text
- Primary (orange) color
- Small font size with letter-spacing
- CSS class: section-header

```css
.section-header {
  @apply text-sm font-semibold uppercase tracking-wide text-primary;
}
```

### Cards
- Light bordered style (not heavy shadows)
- Clean white backgrounds
- Consistent padding (p-4)

### Data Tables
- Header row with muted background
- Dividers between rows
- Grid-based column layout
- Hover states on interactive rows

## Component Patterns

### Stat Cards
- 4-column grid on large screens
- Icon in top-right corner
- Large number display
- Subtitle/description below

### List Tables
- Header row with uppercase labels
- Consistent column widths using grid
- Chevron indicator for clickable rows
- Status badges in rightmost columns

### Status Badges
- Green for connected/approved
- Yellow for pending/warning
- Red for error/rejected
- Outline style with background tint

## Spacing

- Page padding: p-6
- Section margins: border-t pt-6
- Card padding: p-4
- Table cell padding: px-4 py-3
- Gap between cards: gap-4

## Navigation

### Sidebar Items
- py-2.5 px-4 vertical spacing
- 5x5 icon size
- No rounded corners (rounded-none)
- Active state: left border bar + background highlight

### Breadcrumbs
- Primary color for links
- Chevron separator
- Small text size

## Charts

When implementing charts, use these colors:
- Chart 1 (Teal): HSL 187 70% 42%
- Chart 2 (Yellow): HSL 47 80% 65%
- Chart 3 (Pink): HSL 0 60% 75%
- Chart 4 (Orange): HSL 17 80% 55%
- Chart 5 (Green): HSL 140 50% 50%

## Responsive Design

- Mobile: Single column, collapsible sidebar
- Tablet (md): 2-column grids
- Desktop (lg+): 4-column stat grids, full sidebar visible
