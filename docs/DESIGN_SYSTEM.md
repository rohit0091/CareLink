# CareLink Design System ("Calm. Clinical. Alive.")

## Color Tokens (`apps/web/src/app/globals.css`)
- **Primary Gradient:** `#0E7C86` (Deep Teal) → `#2563EB` (Electric Blue)
- **Aurora Glow:** `#5EEAD4` → `#60A5FA`
- **Accent Mint:** `#34D399` (healthy / confirmed)
- **Warm Coral:** `#F97316` (alerts & emergency notice)
- **Surfaces:** Light `#F0FDFA` / `#F8FAFC`; Dark `#0B1220` (deep navy-ink) with translucent glass cards (`backdrop-filter: blur(16px)`).

## Typography (`apps/web/src/app/layout.tsx`)
- **UI:** `Plus Jakarta Sans` (`next/font/google`)
- **Display / Hero:** `Fraunces` (`next/font/google`)

## Before / After Notes
- **Before:** Plain white/slate forms, no dark mode, no brand motifs, static cards.
- **After:** Aurora gradient hero, animated inline SVG ECG line (`animate-ecg`), floating glassmorphism health cards, gradient initials avatars, semantic status badges, dark mode toggle, and `prefers-reduced-motion` support.
