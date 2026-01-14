# CrewIQ Design Guidelines - Premium Construction OS (2024 Refresh)

## Design Approach

**Reference-Based Inspiration:** Linear's precision, Vercel's minimalism, Notion's information density
**Aesthetic:** Clean, sophisticated, premium SaaS platform with dual-mode support
**Brand Evolution:** From bold/vibrant to refined/professional while retaining construction industry strength

## Typography System

**Primary Font:** Inter via Google Fonts CDN
**Monospace Font:** JetBrains Mono for data, codes, technical information

**Hierarchy:**
- Display Headlines: 56px, weight 700, tracking -0.02em, line-height 1.1
- Page Titles: 32px, weight 600, tracking -0.01em
- Section Headers: 20px, weight 600, line-height 1.3
- Subsection Labels: 11px, weight 600, uppercase, tracking 0.08em
- Body Large: 16px, weight 400, line-height 1.6
- Body Standard: 14px, weight 400, line-height 1.5
- Small/Meta: 12px, weight 500, line-height 1.4
- Micro Text: 11px, weight 400

## Layout Architecture

**Spacing Primitives:** Tailwind units of 1, 2, 3, 4, 6, 8, 12, 16, 20, 24 (e.g., p-4, m-8, gap-6)

**Page Structure:**
- Sidebar: 260px fixed width, persistent navigation with icon + label
- Top Navigation: 56px height, fixed position, border-bottom separator
- Main Content: max-w-7xl centered container, px-8 py-12 desktop, px-4 py-6 mobile
- Content Width: max-w-5xl for standard pages, max-w-prose for documentation

**Grid System:**
- Desktop: 12-column grid, gap-6
- Tablet: 8-column grid, gap-4  
- Mobile: Single column, gap-3

**Section Spacing:** py-16 between major page sections (desktop), py-8 mobile

## Component Library

### Buttons
**Primary:** 40px height, px-6, rounded-lg, weight 500, 14px text
**Secondary:** Same dimensions, outlined variant
**Tertiary:** Minimal styling, hover underline
**Icon Buttons:** 36px square, rounded-lg
**Blurred (Hero Overlays):** Backdrop-blur-md, semi-transparent background, no hover effects

### Cards
**Standard:** Rounded-xl (12px), border-width-1, p-6, subtle shadow
**Compact:** p-4, rounded-lg
**Elevated:** p-8, stronger shadow, border-2
**Stat Cards:** Grid layout, 2-4 columns, prominent numbers (32px weight 700), labels (12px weight 500)

### Data Tables
**Row Height:** 52px standard, 44px compact
**Header:** 40px sticky, 12px uppercase weight 600, tracking wide
**Hover State:** Subtle background elevation
**Selected:** Border-left accent (3px width)
**Alternating Rows:** Optional zebra striping for dense tables

### Navigation
**Sidebar Items:** 44px height, pl-3, rounded-lg, icon 20px + text gap-3
**Active Indicator:** Border-left-3 or background fill
**Breadcrumbs:** 13px text, gap-2, slash separators
**Tabs:** Underline style, 48px height, border-b-2 active indicator

### Form Elements
**Input Fields:** 44px height, px-4, rounded-lg, border-width-1
**Select/Dropdown:** Matching input height, chevron-down icon
**Checkboxes:** 18px square, rounded-md
**Radio Buttons:** 18px circle
**Toggle Switches:** 44px width, 24px height, rounded-full track
**Labels:** 14px weight 500, mb-2

### Status Indicators
**Badges:** 24px height, px-3, rounded-full, 12px weight 600
**Dots:** 8px circle indicators for compact status
**Pills:** 28px height, px-3, rounded-lg, removable with X icon
**Progress Bars:** 8px height, rounded-full

### Modals & Overlays
**Modal Backdrop:** Overlay with backdrop-blur-sm
**Modal Panel:** max-w-2xl, rounded-2xl, p-8, centered
**Slide-over:** Fixed right, w-96 to w-[600px], full-height, p-6
**Dropdown Menus:** Rounded-lg, p-2, min-w-48, shadow-lg
**Toast Notifications:** Top-right, rounded-lg, p-4, max-w-md, auto-dismiss

### Data Visualization
**Charts:** Use Recharts or Chart.js via CDN
**Metric Cards:** Large number (48px), trend indicator, sparkline
**Timeline:** Vertical line with milestone dots, left-aligned content
**Kanban Boards:** Column width 320px, card p-4 rounded-lg

## Images

**Hero Section:** Full-width hero image, 65vh height, modern construction site with technology visible (tablets, drones, modern equipment). Subtle gradient overlay from bottom (20% opacity). Content positioned in left third with backdrop-blur buttons.

**Dashboard Screenshots:** Product screenshots showing CrewIQ interface in action, max-w-5xl, rounded-xl, subtle shadow, 2x retina resolution

**Feature Photography:** High-quality construction imagery showing workers using tablets/mobile devices, teams collaborating, modern job sites. Images at 2-3 column width in feature grids, rounded-lg, aspect-ratio-16/9

**Team Section:** Professional headshots, 160px circles or rounded-lg squares in 3-4 column grid

**Inline Illustrations:** Use Heroicons for UI icons (24px standard, 20px compact), linear style

## Responsive Breakpoints

**Mobile:** < 768px - Stack all grids to single column, collapse sidebar to bottom nav or hamburger
**Tablet:** 768px-1024px - 2-column grids, collapsible sidebar
**Desktop:** 1024px-1440px - Full layout
**Wide:** > 1440px - Constrained max-width, increased spacing

## Animations

**Transitions:** 200ms ease for color/opacity, 300ms ease-out for transforms
**Hover States:** Subtle scale (1.02) or opacity (0.85) changes
**Focus Rings:** 3px offset, 200ms transition
**Page Loads:** Staggered fade-in for lists (50ms delay between items)
**Skeleton Loading:** Pulse animation for loading states
**Scroll Animations:** Minimal use - fade-in on first viewport entry only

**Motion Guidelines:** Respect prefers-reduced-motion, disable all non-essential animations

## Accessibility

**Contrast:** 4.5:1 minimum for standard text, 3:1 for large (18px+)
**Focus Indicators:** Visible focus ring on all interactive elements, 3px width
**Keyboard Navigation:** Full support with visible focus states
**Screen Readers:** Semantic HTML5, descriptive ARIA labels
**Touch Targets:** 44px minimum for mobile interactive elements

## Key Principles

1. **Information Density:** Pack data intelligently with clear hierarchy, generous whitespace between grouped elements
2. **Dual-Mode Excellence:** Design works equally well in both themes, using semantic approach
3. **Micro-Interactions:** Polished hover/focus states, smooth transitions, subtle feedback
4. **Professional Minimalism:** Clean layouts, restrained decoration, purpose-driven design
5. **Construction Context:** Industrial strength meets modern tech sophistication
6. **Clarity First:** Readable typography, clear visual hierarchy, obvious interaction patterns
7. **Consistent Spacing:** Use defined spacing scale religiously across all components
8. **Performance:** Optimize images (WebP format), lazy load below fold, minimize animation complexity