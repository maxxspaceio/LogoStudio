---
name: "Obsidian Studio — 解构坊 LogoStudio"
description: "Warm obsidian desktop design system for a precision Windows logo design studio combining Figma-grade vector tools, AI generation, and inspiration curation."
---

## Overview

**Obsidian Studio** is the visual language for **解构坊 LogoStudio**, a Windows desktop logo design application built for brand designers, indie makers, and creative teams. It blends the tactile precision of professional vector studios (Figma, Adobe Illustrator) with modern modular floating panels, warm obsidian surfaces that prevent eye fatigue during long vector sessions, and crisp vermilion-amber accents that guide focus without competing with the artwork on the artboard.

- **Audience:** Brand designers, UI/UX designers, and founders crafting app icons, wordmarks, and geometric marks on Windows.
- **Design Style:** Modern Pro-Tool Dark Studio — tonal obsidian layers, crisp 1px hairlines, modular floating toolbars and inspectors over an expansive canvas stage.

## Colors

The palette pairs warm obsidian neutral surfaces (`#141312` to `#363433`) with a vivid vermilion primary (`#EF6551` / `#FFB4A8`) and warm amber tertiary (`#FFB95F`) for active tools, selection handles, and primary export actions.

- **Primary:** Vermilion (`#EF6551` container, `#FFB4A8` dark primary) signals active vector tools, primary CTAs, and selected layers.
- **Tertiary:** Amber (`#FFB95F`) highlights AI skill triggers, construction-guide overlays, and inspection badges.
- **Surfaces:** Warm deep charcoal tiers (`#0F0E0D` canvas well, `#1C1B1A` floating panels, `#2B2A29` interactive controls) prevent pure-black halation while keeping the central 1024×1024 artboard as the visual hero.

```yaml
colors:
  studio-border: "#2E2C2A"
  studio-border-strong: "#423F3C"
  text-muted: "#93908E"
  guide-cyan: "#38BDF8"
  guide-crimson: "#F43F5E"
  success: "#34D399"
  on-success: "#052E16"
  light:
    primary: "#A83223"
    on-primary: "#FFFFFF"
    primary-container: "#C94A38"
    on-primary-container: "#FFFBFF"
    secondary: "#8D4C42"
    on-secondary: "#FFFFFF"
    secondary-container: "#FFAC9E"
    on-secondary-container: "#7A3D34"
    tertiary: "#825100"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#A36700"
    on-tertiary-container: "#FFFBFF"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FDF8F6"
    on-background: "#1C1B1A"
    surface: "#FDF8F6"
    surface-dim: "#DDD9D7"
    surface-bright: "#FDF8F6"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F7F3F0"
    surface-container: "#F2EDEB"
    surface-container-high: "#ECE7E5"
    surface-container-highest: "#E6E2DF"
    on-surface: "#1C1B1A"
    surface-variant: "#FDDBD5"
    on-surface-variant: "#58413D"
    outline: "#8C716C"
    outline-variant: "#E0BFBA"
  dark:
    primary: "#FFB4A8"
    on-primary: "#680200"
    primary-container: "#EF6551"
    on-primary-container: "#450100"
    secondary: "#FFB4A8"
    on-secondary: "#542018"
    secondary-container: "#73382F"
    on-secondary-container: "#F5A496"
    tertiary: "#FFB95F"
    on-tertiary: "#472A00"
    tertiary-container: "#CA8100"
    on-tertiary-container: "#2E1A00"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#141312"
    on-background: "#E6E2DF"
    surface: "#141312"
    surface-dim: "#141312"
    surface-bright: "#3A3938"
    surface-container-lowest: "#0F0E0D"
    surface-container-low: "#1C1B1A"
    surface-container: "#211F1E"
    surface-container-high: "#2B2A29"
    surface-container-highest: "#363433"
    on-surface: "#E6E2DF"
    surface-variant: "#58413D"
    on-surface-variant: "#E0BFBA"
    outline: "#A78A85"
    outline-variant: "#58413D"
```

## Typography

**Manrope** drives panel headers and brand titles with geometric clarity; **Geist** handles compact UI controls, layer rows, and inspector labels; **Geist Mono** renders pixel coordinates, zoom percentages, hex codes, and keyboard shortcuts with strict tabular alignment.

```yaml
typography:
  display-lg:
    fontFamily: "Manrope"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Manrope"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Manrope"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.2px
  title-sm:
    fontFamily: "Manrope"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  body-md:
    fontFamily: "Geist"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Geist"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0px
  label-md:
    fontFamily: "Geist"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Geist"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.2px
  mono-sm:
    fontFamily: "Geist Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

The Windows desktop workspace uses a **Modular Floating Studio** layout built on a 4px micro-step and 8px base rhythm. Floating panels (`rounded-lg`, `1px` hairline border) sit over a continuous `#0F0E0D` canvas well, leaving clean breathing room around the central 1024×1024 artboard.

- **Top Command Bar:** 48px unified header combining Windows window chrome, app brand, module switcher (`手工设计`, `AI 生成`, `灵感库`), format presets, zoom/undo controls, and file actions.
- **Left Tool Rail:** 48px floating vertical pill dock for core vector tools (`V`, `P`, shapes, text, `H`, `I`, reset).
- **Left Layers & Guides Panel:** 268px floating panel for `图层 / 组件库` tabs, layer tree, and `构造图 · 构造辅助层` controls.
- **Right Inspector Panel:** 288px floating panel for `属性 / 设计系统 / 变体快照 / 验收` tabs, boolean/align operations, and background settings.
- **Bottom Live Preview Dock:** Floating pill bar beneath the artboard displaying live multi-size (`180px`, `120px`, `64px`, `32px`, `深色底 64`, `圆形遮罩`) and adaptive icon mode (`Default`, `Dark`, `Clear`, `Tinted`) previews.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  panel-pad: 12px
  stage-pad: 12px
```

## Elevation & Depth

Depth is communicated through **Tonal Layers** and **1px Hairline Borders** (`border-studio-border`) rather than heavy drop shadows. Floating panels use `surface-container-low` (`#1C1B1A`) over the recessed `surface-container-lowest` (`#0F0E0D`) canvas well, with `surface-container-high` (`#2B2A29`) for active controls and subtle ambient elevation (`0 8px 24px rgba(0,0,0,0.36)`) reserved for floating docks over the artboard.

## Shapes

**Crisp Pro-Tool 6px/8px** geometry keeps controls sharp and technical without feeling sterile.

```yaml
rounded:
  xs: 4px
  sm: 6px
  DEFAULT: 6px
  md: 8px
  lg: 12px
  full: 9999px
```

## Motion & Micro-interaction

Interactions are immediate and mechanical: tool switches, layer hovers, and toggle states snap in `100ms` with `ease-out`. Panel drawers and modal sheets enter smoothly in `200ms` (`cubic-bezier(0.2, 0, 0, 1)`).

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of Voice:** Concise, precise, and designer-centric in Simplified Chinese (matching the Windows app's native locale), paired with standard vector/Figma terminology (`1024×1024pt`, `V`, `P`, `Default / Dark / Clear / Tinted`).
- **Action Labels:** Direct verb/noun studio labels (`新建`, `打开`, `保存`, `导出`, `隐藏构造辅助层`, `解构视图`).
- **Numbers & Coordinates:** Always `tabular-nums` in `Geist Mono` (`99%`, `100%`, `180px`, `90%`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
