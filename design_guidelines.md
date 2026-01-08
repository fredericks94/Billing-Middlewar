# CrewIQ Design Guidelines - Premium Construction OS

## Design Philosophy

**Brand Identity:** CrewIQ - Modern Construction Operating System
**Aesthetic:** Bold, tech-forward, premium dark-mode platform with vibrant accents
**Vibe:** Fintech meets construction - professional yet exciting, breaking traditional industry software norms

**Design Approach:** Hybrid - Drawing from Linear's precision, Stripe's sophistication, and modern fintech platforms' boldness, adapted for construction workflows.

## Core Color System

### Primary Palette
**Electric Teal:** #00D9A5 (HSL: 166 100% 43%) - Primary actions, active states, success indicators
**Cyber Cyan:** #06B6D4 (HSL: 187 94% 43%) - Secondary accents, information, links
**Hot Coral:** #FF6B6B (HSL: 0 100% 71%) - Warnings, urgent actions, attention draws
**Sunset Orange:** #FF8C42 (HSL: 24 100% 63%) - Alerts, important highlights

### Foundation Colors
**Deep Space:** #0a0e1a (darkest backgrounds, main canvas)
**Navy Command:** #172554 (sidebar, elevated panels)
**Slate Elevation:** #1e293b (cards, secondary surfaces)
**Charcoal Panel:** #334155 (muted backgrounds, disabled states)

### Status Indicators
**Success:** Electric Teal #00D9A5
**Warning:** Sunset Orange #FF8C42
**Error:** Hot Coral #FF6B6B
**Info:** Cyber Cyan #06B6D4
**Neutral:** Slate #64748b

## Typography System

**Primary Font:** Inter (web-safe fallback: system-ui)
**Mono Font:** JetBrains Mono (data, codes, technical info)

**Hierarchy:**
- Hero Headlines: 48-64px, bold (900), tight leading (-0.02em)
- Page Titles: 24-32px, bold (700)
- Section Headers: 12px, semibold (600), uppercase, wide tracking (0.1em)
- Body Large: 16px, medium (500)
- Body Standard: 14px, regular (400)
- Small Text: 12px, medium (500)
- Metadata: 11px, regular (400), muted

## Premium Visual Effects

### Glassmorphism
Apply to floating panels, modals, overlays, and navigation elements. Combine semi-transparent backgrounds with backdrop blur (12-24px), subtle borders, and inner shadows for depth.

### Neon Glow System
**Primary Glow:** Electric teal shadows on buttons, cards, active elements
**Accent Glow:** Coral/orange glow for urgent/warning states
**Subtle Glow:** Cyan glow on hover states, secondary interactions
**Pulsing Glow:** Animated glow for notifications, real-time updates

### Gradient Treatments
**Hero Gradients:** Radial from electric teal center fading to deep space
**Panel Gradients:** Subtle navy to deep space vertical gradients
**Accent Gradients:** Teal to cyan horizontal on feature highlights
**Warning Gradients:** Coral to orange on alert panels

## Fun & Interactive Features

### Focus Mode (Screen Dimming)
**Toggle Button:** Eye icon in the header toolbar, glows when active
**Dimming Overlay:** 10-70% opacity black overlay, pointer-events: none
**Persistence:** Settings saved to localStorage for user preference

### Confetti Celebrations
Use `useConfetti()` hook for success moments:
- `success()` - Standard confetti burst from center
- `celebrate()` - Multi-wave celebration from both sides
- `fire(options)` - Custom confetti with color/particle control
**Trigger Points:** Job completion, invoice approval, milestone achievements

### Animated Backgrounds
**Floating Particles:** Subtle teal orbs drifting across the background
**Blob Animation:** Slow-moving gradient orbs with blur for ambient effect
**Use Sparingly:** Only on landing pages or hero sections

### Micro-Interactions
**Sparkle on Hover:** `.sparkle-on-hover` class adds sparkle dots on hover
**Rainbow Border:** `.rainbow-border` cycles through brand colors
**Animated Gradient Text:** `.text-gradient-animated` flowing color shift
**Float Animation:** `.animate-float` gentle up/down motion for hero elements

### Loading States
**Shimmer Effect:** `.shimmer` or `.shimmer-teal` for skeleton loading
**Glow Pulse:** `.animate-glow-pulse` or `.animate-coral-glow-pulse`
**Fade Transitions:** `.animate-fade-in`, `.animate-fade-in-up`

## Layout Architecture

### Page Structure
**Full-page wrapper:** Deep space background with subtle grid texture
**Sidebar:** 280px fixed width, navy command background, persistent navigation with active state glow
**Main Content:** Max-width 1440px, centered, generous padding (48-64px desktop, 24px mobile)
**Top Bar:** 64px height, glass panel with backdrop blur, fixed position

### Spacing Scale
**Base unit:** 4px
**Common spacing:** 8px, 12px, 16px, 24px, 32px, 48px, 64px
**Section spacing:** 80-120px vertical between major sections
**Component padding:** 16-24px cards, 12-16px buttons, 8px inputs

### Grid System
**Desktop:** 12-column grid, 24px gutters
**Tablet:** 8-column grid, 16px gutters
**Mobile:** 4-column grid, 12px gutters

## Component Patterns

### Buttons
**Primary:** Electric teal background, white text, strong glow effect, 40px height, 12px border radius
**Secondary:** Transparent background, teal border with glow, teal text
**Danger:** Hot coral background, white text, coral glow
**Ghost:** Transparent, subtle hover glow, minimal styling
**Blurred (for image overlays):** Glass panel effect with backdrop blur, no hover states needed

### Cards
**Standard:** Slate elevation background, subtle border, 16px border radius, hover glow
**Elevated:** Navy command background, stronger border, 24px padding, premium shadow
**Glass:** Semi-transparent with heavy backdrop blur, teal border glow
**Feature Cards:** Gradient backgrounds, large padding (32px), bold typography

### Data Tables
**Row Height:** 48px standard, 40px compact
**Headers:** 12px uppercase, wide tracking, sticky positioning
**Hover States:** Subtle teal glow on row
**Selected State:** Teal border-left accent, elevated background
**Dense Mode:** Available for power users, 36px rows

### Navigation
**Sidebar Items:** 40px height, 12px left padding, teal left border on active, glow on hover
**Breadcrumbs:** Small text with cyber cyan separators
**Tabs:** Underline style with teal active indicator, 48px height

### Form Elements
**Input Fields:** 44px height, slate background, teal focus ring with glow, 8px border radius
**Select Dropdowns:** Matching input styling, chevron icon
**Checkboxes/Radio:** Teal accent color, glow on checked state
**Toggle Switches:** Modern iOS-style, teal active state

### Badges & Pills
**Status Badges:** Small (24px height), rounded-full, subtle glow matching status color
**Filter Pills:** 32px height, toggle states with teal active glow
**Count Badges:** Circular, coral background for attention, teal for info

### Modals & Overlays
**Modal Backdrop:** Dark overlay (80% opacity) with blur
**Modal Panel:** Glass panel effect, centered, 600px max-width, 32px padding
**Drawer:** Slide from right, full-height glass panel, 400px width
**Toasts:** Top-right, glass effect, auto-dismiss, status-colored accent

## Animations

**Micro-interactions:** 200ms ease-out for color/opacity, 300ms for transforms
**Page Transitions:** 400ms smooth fade, stagger elements 50ms apart
**Glow Pulse:** 2000ms infinite for attention states
**Hover States:** Instant glow appearance, 200ms fade out
**Loading States:** Shimmer effect with teal gradient sweep
**Scroll Animations:** Subtle fade-in on viewport enter (avoid overuse)

## Images

### Hero Section
**Large hero image:** Full-width, 60-70vh height, modern construction site showing technology/equipment
**Treatment:** Subtle gradient overlay (deep space to transparent), content positioned over left/center third
**Mobile:** Reduce to 50vh, ensure text contrast

### Content Images
**Feature sections:** High-quality construction photography showing CrewIQ in action (tablets/mobile in field)
**Team photos:** Professional but authentic, showing diversity and modern construction culture
**Dashboard screenshots:** Polished product screenshots with subtle glow effects

### Image Guidelines
Use sharp, high-resolution imagery (2x retina minimum)
Prefer images with tech elements visible (tablets, modern equipment)
Apply subtle teal color grading for brand consistency
Avoid traditional stock construction photos - choose modern, tech-forward imagery

## Responsive Breakpoints

**Mobile:** < 768px (single column, stacked navigation)
**Tablet:** 768-1024px (2-column grids, collapsible sidebar)
**Desktop:** 1024-1440px (full layout)
**Wide:** > 1440px (max-width container, enhanced spacing)

## Accessibility

**Contrast Ratios:** Maintain 4.5:1 minimum for text, 3:1 for large text
**Focus States:** Visible teal glow ring on all interactive elements
**Keyboard Navigation:** Full support, visible focus indicators
**Screen Readers:** Semantic HTML, ARIA labels on complex interactions
**Motion:** Respect prefers-reduced-motion, disable animations

## Key Principles

1. **Bold & Vibrant:** Don't shy from electric teal and coral accents - embrace the energy
2. **Glass Everything:** Layer translucent panels for depth and premium feel
3. **Glow Purposefully:** Use glows to guide attention and indicate interactivity
4. **Data-Dense but Beautiful:** Pack information while maintaining visual breathing room
5. **Professional Spice:** Balance excitement with construction industry professionalism
6. **Tech-Forward:** Feel like a modern SaaS platform, not traditional construction software
7. **Smooth & Polished:** Every interaction should feel premium and intentional