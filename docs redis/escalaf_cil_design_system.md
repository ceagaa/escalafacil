---
name: "EscalaFácil"
description: "Mobile-first dark-mode design system for event volunteer scheduling, shift coordination, and public roster sharing."
---

## Overview

EscalaFácil is a mobile-first volunteer and shift management system built for event coordinators and volunteers on the move. The interface prioritizes rapid scanning of shifts, clear coverage status, and effortless one-handed operation in dark environments. Inspired by modern scheduling and event apps (Luma, 7shifts, Linear), it pairs deep obsidian-slate surfaces with a crisp teal primary action color (`#0F766E`) and emerald status indicators, reserving crimson strictly for destructive actions and alerts.

## Colors

The palette uses deep neutral slate surfaces to eliminate halation in dark mode, paired with Teal (`#0F766E` in `primary-container` and light `primary`) for primary calls to action and bright Aqua Teal (`#5EEAD4` in dark `primary`) for active indicators and links. Semantic emerald (`success`) signals filled shifts and WhatsApp actions, while crimson (`error`) is isolated to destructive actions and risk zones.

```yaml
colors:
  success: "#10B981"
  on-success: "#052E16"
  success-container: "#064E3B"
  on-success-container: "#A7F3D0"
  warning: "#F59E0B"
  on-warning: "#451A03"
  warning-container: "#78350F"
  on-warning-container: "#FDE68A"
  light:
    primary: "#0F766E"
    on-primary: "#FFFFFF"
    primary-container: "#0F766E"
    on-primary-container: "#FFFFFF"
    secondary: "#115E59"
    on-secondary: "#FFFFFF"
    secondary-container: "#CCFBF1"
    on-secondary-container: "#042F2E"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FCF8FF"
    on-background: "#1B1B24"
    surface: "#FCF8FF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F5F2FF"
    surface-container: "#F0ECF9"
    surface-container-high: "#EAE6F4"
    surface-container-highest: "#E4E1EE"
    on-surface: "#1B1B24"
    on-surface-variant: "#464555"
    outline: "#777587"
    outline-variant: "#C7C4D8"
  dark:
    primary: "#5EEAD4"
    on-primary: "#042F2E"
    primary-container: "#0F766E"
    on-primary-container: "#FFFFFF"
    secondary: "#5EEAD4"
    on-secondary: "#042F2E"
    secondary-container: "#134E4A"
    on-secondary-container: "#CCFBF1"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#0E0D16"
    on-background: "#E4E1EE"
    surface: "#13121B"
    surface-container-lowest: "#0E0D16"
    surface-container-low: "#1B1B24"
    surface-container: "#1F1F28"
    surface-container-high: "#2A2933"
    surface-container-highest: "#35343E"
    on-surface: "#E4E1EE"
    on-surface-variant: "#ACAAB6"
    outline: "#918FA1"
    outline-variant: "#302F39"
```

## Typography

**Wix Madefor Display** gives headings and KPIs geometric clarity, while **Instrument Sans** ensures crisp legibility for volunteer names, timestamps, and form labels at mobile sizes. **Source Code Pro** is reserved for tabular codes and link previews. Timestamps and counters always use `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Wix Madefor Display"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Wix Madefor Display"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.4px
  headline-lg:
    fontFamily: "Wix Madefor Display"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: -0.3px
  headline-md:
    fontFamily: "Wix Madefor Display"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: -0.2px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: -0.1px
  title-sm:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.4px
  mono-sm:
    fontFamily: "Source Code Pro"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

Mobile-first single-column fluid grid (`390px` base viewport) with consistent `16px` horizontal page padding (`page-margin`) and `8px` base rhythm. Persistent bottom navigation leaves a `96px` safe bottom clearance on scrollable pages so content is never obscured.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 24px
  page-margin: 16px
```

## Elevation & Depth

Tonal layering replaces heavy drop shadows. The root canvas uses `surface-container-lowest`, primary cards sit on `surface-container-low`, interactive rows and inputs sit on `surface-container`, and modals or bottom sheets elevate to `surface-container-high` with a subtle `1px` `outline-variant` border.

## Shapes

Modern iOS-inspired continuous concentric curves: `10px` (`rounded-sm`) for compact inner rows, menu items, and tags; `14px` (`rounded`) for inputs, search fields, and icon tiles; `20px` (`rounded-md`) for cards, list groups, and popovers/kebab menus; `24px` (`rounded-lg`) for elevated containers; `28px` (`rounded-xl`) for bottom sheets; and `9999px` (`rounded-full`) for primary action buttons, selection pills, status badges, avatars, and segmented controls.

```yaml
rounded:
  sm: 10px
  DEFAULT: 14px
  md: 20px
  lg: 24px
  xl: 28px
  full: 9999px
```

## Motion & Micro-interaction

Fast, tactile transitions (`120ms` ease-out) on button presses, tab switches, and availability toggles. Bottom sheets and modals enter in `240ms` with smooth deceleration.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

Portuguese (pt-BR), direct, warm, and action-oriented. Use sentence case for headings and labels. Dates use `DD/MM/YYYY` or compact weekday format (`Sex · 23/07`), and times use 24-hour `HH:MM` format with tabular numerals.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Menu** → `@components/menu.html` — `menu-kebab`, `menu-popover`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
