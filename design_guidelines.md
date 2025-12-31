# Design Guidelines: CrewIQ Smart Construction Platform

## Design Approach

**Brand:** CrewIQ - Smart Construction. Powered by AI.
**Selected System:** Modern construction management design system
**Rationale:** Professional, clean interface optimized for construction management workflows.

## Core Color Palette

**Primary Color:** Green (#2ECC71) - HSL: 145 63% 49%
**Accent Color:** Teal (#2BA3A3) - HSL: 187 70% 42%
**Sidebar/Background Dark:** Dark Charcoal (#1A252F) - HSL: 209 29% 14%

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

### Sidebar (CrewIQ Style)
- Dark background (--sidebar: 209 29% 14%)
- White/light gray text
- Green accent bar on left of active item (w-1 bg-primary rounded-r)
- Logo with app name at top
- Footer with Profile, Help, Collapse options
- No group labels visible (clean list)

### Page Headers
- "HOME" breadcrumb link in primary color
- Company/page name as main heading
- Horizontal dividers between sections

### Section Headers
- Uppercase text
- Primary (green) color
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
- Chart 1 (Teal): HSL 178 60% 41%
- Chart 2 (Green/Primary): HSL 145 63% 49%
- Chart 3 (Success Green): HSL 147 43% 52%
- Chart 4 (Warning Yellow): HSL 37 79% 57%
- Chart 5 (Destructive Red): HSL 0 71% 61%

## Responsive Design

- Mobile: Single column, collapsible sidebar
- Tablet (md): 2-column grids
- Desktop (lg+): 4-column stat grids, full sidebar visible
