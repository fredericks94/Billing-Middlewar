# Design Guidelines: CrewIQ Smart Construction Platform

## Design Approach

**Brand:** CrewIQ - Smart Construction. Powered by AI.
**Selected System:** Premium modern SaaS design system
**Rationale:** Professional, premium interface optimized for construction management workflows with a "million dollar app" aesthetic.

## Official Logo

**Logo File:** `attached_assets/e95ed742-c511-482f-bd02-8218fd103ecc_1767152987539.png`

### Logo Usage Guidelines
- Always use the official logo file, never recreate or approximate
- Maintain clear space around the logo (minimum padding equal to logo height / 4)
- Logo includes the brain icon with CrewIQ wordmark and tagline
- Use on dark navy backgrounds for best visibility
- Add subtle emerald glow effect on hover for premium feel

### Logo Import
```tsx
import crewIqLogo from "@assets/e95ed742-c511-482f-bd02-8218fd103ecc_1767152987539.png";
```

## Core Color Palette

### Primary Colors
**Primary Emerald Green:** #10B981
- HSL: 160 84% 39%
- Usage: Primary buttons, active states, brand accents, icons
- Glow effect class: `.emerald-glow`

**Dark Navy Background:** #0F172A
- HSL: 222 47% 11%
- Usage: Sidebar, dark mode backgrounds, landing page hero
- Provides premium dark theme foundation

### Accent Colors
**Accent Teal:** #2BA3A3
- HSL: 168 60% 40%
- Usage: Secondary highlights, gradients, visual variety

### Supporting Colors
**Success:** Same as Primary (#10B981)
**Warning:** #EAB308 (HSL: 37 79% 57%)
**Destructive:** #EF4444 (HSL: 0 71% 61%)

## Premium Design Utilities

### Glassmorphism
Use the `.glass-card` class for premium glass effects:
```css
.glass-card {
  background: hsl(var(--card) / 0.7);
  backdrop-filter: blur(20px) saturate(1.5);
  border: 1px solid hsl(var(--border) / 0.3);
}
```

### Emerald Glow Effects
- `.emerald-glow` - Standard glow
- `.emerald-glow-subtle` - Subtle glow for hover states
- `.emerald-glow-intense` - Strong glow for emphasis

### Premium Gradients
- `.premium-gradient` - Primary emerald to teal gradient
- `.premium-gradient-subtle` - Subtle version for backgrounds
- `.text-gradient-hero` - Hero text gradient (white to emerald)

### Button Effects
- `.button-emerald-glow` - Button with emerald glow on hover

## Theme Configuration

### Light Mode
- Background: Near-white (#F8FAFC)
- Foreground: Dark navy
- Cards: White with subtle borders
- Sidebar: Always dark navy for brand consistency

### Dark Mode
- Background: Dark navy (#0F172A)
- Foreground: Near-white (#F8FAFC)
- Cards: Elevated dark surfaces
- Full dark navy theme

## Typography System

**Font Family:** Inter, system fonts fallback

**Hierarchy:**
- Hero Headlines: text-5xl to text-8xl font-bold
- Page Headers: text-xl font-semibold
- Section Headers: text-sm font-semibold uppercase tracking-wide text-primary
- Card Titles: text-sm font-medium
- Body Text: text-sm
- Table Headers: text-xs font-medium uppercase tracking-wide text-muted-foreground
- Metadata: text-xs text-muted-foreground

## Layout Components

### Sidebar (CrewIQ Style)
- Dark navy background (--sidebar: 222 47% 11%)
- Light text for contrast
- Emerald green accent bar on active items
- Official logo prominently displayed in header
- Subtle glow effect on logo hover

### Landing Page
- Dark navy background throughout
- Large hero with logo and tagline
- Glassmorphism cards and elements
- Floating orb animations in background
- Premium gradient accents
- Smooth framer-motion animations

### Cards
- Use `.glass-card` for premium glass effect
- Subtle hover lift animations
- Emerald glow on hover for interactive cards

## Spacing

- Page padding: p-6
- Section margins: border-t pt-6
- Card padding: p-4 to p-6
- Table cell padding: px-4 py-3
- Gap between cards: gap-4 to gap-6

## Animations

### Recommended Animations
- Fade in up for sections: `animate-fade-in-up`
- Staggered animations: `stagger-1` through `stagger-9`
- Premium transitions: `transition-premium`
- Floating orbs for backgrounds
- Smooth hover transforms

### Framer Motion Patterns
```tsx
const fadeInUp = {
  hidden: { opacity: 0, y: 30 },
  visible: { opacity: 1, y: 0 }
};
```

## Charts

When implementing charts, use these colors:
- Chart 1 (Teal): HSL 168 60% 40%
- Chart 2 (Emerald/Primary): HSL 160 84% 39%
- Chart 3 (Success): HSL 147 43% 52%
- Chart 4 (Warning): HSL 37 79% 57%
- Chart 5 (Destructive): HSL 0 71% 61%

## Responsive Design

- Mobile: Single column, collapsible sidebar
- Tablet (md): 2-column grids
- Desktop (lg+): 4-column stat grids, full sidebar visible, maximum premium effects
