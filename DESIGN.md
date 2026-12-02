---
version: alpha
name: Cordi
description: "One brand, five individually art-directed experiences. Connected Warmth is the patient direction; the professional workspaces have their own character."
colors:
  primary: "#42685B"
  on-primary: "#FFFFFF"
  surface: "#FFFFFF"
  patient:
    canvas: "#F4F6F5"
    tint: "#E8EFEB"
    primary: "#42685B"
    ink: "#25332F"
    muted: "#63736D"
    line: "#DFE6E2"
  practitioner:
    canvas: "#F5F7FA"
    tint: "#EAF0F8"
    primary: "#3F638D"
    ink: "#273344"
    muted: "#657184"
    line: "#DFE5EC"
  reception:
    canvas: "#F3F5F7"
    tint: "#E5EDF8"
    primary: "#234F83"
    ink: "#202C3B"
    muted: "#53657A"
    line: "#DCE2E9"
    navigation: "#253B52"
  coordination:
    canvas: "#FFFFFF"
    tint: "#F0F1EF"
    primary: "#202421"
    ink: "#1D211F"
    muted: "#686E6A"
    line: "#E4E6E3"
  administration:
    canvas: "#F7F7F5"
    tint: "#E9EDE9"
    primary: "#3B4B42"
    ink: "#292C29"
    muted: "#696F69"
    line: "#E1E4DF"
  status:
    success: "#42664E"
    caution: "#805B25"
    danger: "#A13E32"
    neutral: "#59636A"
typography:
  headline-lg:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: -0.035em
  headline-md:
    fontFamily: Inter
    fontSize: 22px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: -0.02em
  body-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
  label-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.4
rounded:
  sm: 6px
  md: 10px
  lg: 14px
  xl: 20px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  xxl: 48px
  sm-screen:
    gutter: 16px
    margin: 16px
  lg-screen:
    gutter: 24px
    margin: 32px
motion:
  state-change:
    duration: 120ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 160ms
    timingFunction: ease-in
---
# Cordi design foundation

## Overview

Cordi supports post-cancer care at Institut Rafaël. One coherent brand, five independently crafted experiences: Connected Warmth (CordiMoi), Clinical Precision (CordiThéra), Operational Clarity (CordiDesk), Timeless Utility (Coordination), Intelligent Order (Administration). The user approved these directions, not every implementation screenshot. This document proposes working tokens, not immutable branding. Review each workspace specification in `design/workspaces/`. Do not infer aesthetic approval from a previous code release. Aspirational references are the craftsmanship of exceptional consumer and professional products, not imitation of a particular company's interface.

Human warmth means respect, understandable language, considered typography, clear actions and relationships. It does not require pastels, sentimentality or a minimal number of controls. Professional efficiency and calm coexist. Preserve autonomy. Beauty and usability are both required; neither is a proxy for the other.

## Colors

Use semantic role-specific palettes, with white or neutral surfaces and legible text. Patient mineral-sage is gentle without making every card green. Practitioner blue is purposeful and selective. Reception uses stronger navy and blue, with status colors reserved for operational meaning. Coordination is almost monochromatic; use soft neutral surfaces and selective black emphasis, retaining functional status colors. Administration is neutral and understated. Shared status semantics must be consistent and never rely on color alone. Validate every actual foreground/background pairing including tints, hover, focus and selected states; tokens alone do not guarantee contrast. Adjust derived colors as needed and record material changes. No claim that a hue prevents fatigue; validate with users.

## Typography

Inter is a proposed starting point; use a locally available, licensed sans-serif and a reliable system fallback if unavailable. Do not introduce remote font calls containing user context. Use readable body text, purposeful weight contrast, comfortable leading, tabular numerals for comparable times and counts, and sentence case. Patient text and critical professional controls should generally be at least 16 CSS px; secondary professional text can be 14 where legible. Smaller metadata is exceptional, not a way to squeeze content. Respect zoom, font scaling and translated strings. Avoid generic bold-everything typography or prominent headings without hierarchy. Typography is optical, not simply a scale.

## Layout

Compose the screen as a whole. Establish common horizontal and vertical anchors, consistent page insets, section relationships, meaningful density and intentional negative space. When adjacent sections have a shared visual relationship, align headings and boundaries using shared grid rows or put subsequent sections in a new full-width row. Unequal lengths are legitimate in genuinely independent work panes; never force equal heights with giant blank regions. Use grids as instruments, not rigid templates. No unexplained independent column stacks, clipped labels, collisions or arbitrary gaps. Dividers have breathing room on both sides; do not touch icons or text. Match comparable row baselines and align numerical columns. Use containers only when they help grouping or interaction.

Design mobile as a product experience, not a squeezed desktop. Use labelled compact navigation, safe areas and device-appropriate content priority. No wrapped two-row primary menus. Use a single row of up to five primary destinations when practical, with a labelled More menu and all other routes reachable. Professional mobile task priorities differ from patient priorities. Desktop workspaces retain visible navigation labels. See design/UX.md and acceptance matrix for reflow and state tests. Page gutters are shared by comparable routes; exceptions require a reason.

## Elevation & Depth

Use tonal hierarchy, spacing and selective borders. Shadows communicate elevation, not a default decorative layer. Floating controls and dialogs may use restrained depth; flat lists and open sections are equally valid. Avoid generic card walls, dashed-box failure defaults and nested bordered elements that imply separate controls when they are not. Error states are real components with hierarchy and recovery, not decoration.

## Shapes

Use restrained rounding appropriate to scale and role. A patient appointment card may use softer geometry than a professional work table. Buttons, fields, selectors and icon containers should have coherent anatomy rather than identical shapes regardless of purpose. Do not confuse a pill with a control unless it behaves like one. Icons should have consistent optical sizing and stroke weight, meaningful labels, adequate spacing and discernible focus. Shared brand mark must not be repeated in one composition without a deliberate reason.

## Motion & Micro-interaction

Motion should communicate change, position and feedback. Keep core actions fast and stable, animate transform or opacity where useful, avoid layout jitter and animation that blocks work. A custom authentication illustration is a proposed opportunity for distinctive brand expression: explore calm, nonliteral metaphors for continuity and accompaniment, avoid generic hospital imagery or ornamental circles that fill space without meaning. Prefer a brief finite entrance with a static resting frame, or user-controlled motion if continuous. Provide a static reduced-motion alternative and ensure the form works independently of assets. No flashing or uncontrolled distracting animation. Do not prescribe illustration everywhere or make animation mandatory on login if a stronger static concept wins.

## Voice & Content Strategy

Clear French and English with accurate product language. Human rather than institutional. Use Votre équipe de soins only for a verified actual care team; Vos contacts de soins for narrower appointment-derived contacts. Avoid Vos interlocuteurs. Do not invent disciplines, names, clinical values or appointment preparation advice. No recovery-as-performance framing. Distinguish a real empty result, loading, permissions, stale data and failures. Tell users what happened and what they can do, without diagnosing an unknown failure as a connection issue. Show meaningful status once unless repetition is necessary for access or comprehension.

## Components

Every kind of UI element, its allowed variants and its consistency rule: `@design/components/INVENTORY.md`. Two rules sit above every family: the same kind of element looks the same in every space (only the accent changes), and a different kind never borrows another's look (a selected option, a badge or an answer never looks like a button; an empty state never looks like an error). Component anatomy and examples: `@design/components/ANATOMY.md`. Every element as currently rendered: `design/specimen/ui-elements.html`. Review the workspace-specific requirements for context. Reuse shared primitives for behavior and accessibility, but independently compose components to fit tasks. Each card should have a purpose, hierarchy, content relationships and actions; inspect it with actual text lengths. Build reusable components only after their visual quality is established. Use design tokens for values, not as a substitute for composition. Page-level actions belong near the heading or relevant context, not in an unrelated full-width control. Search, date navigation, filtering and selection should form meaningful working toolbars.

## Do's and Don'ts

Do compare actual rendered screens with approved references. Do prioritize real user tasks, optically balanced layouts, deliberate whitespace, visible labels and reliable states. Do allow innovative layouts and appropriate density. Do test changes with French, English, large text, narrow screens and long data. Do report gaps honestly. Do not preserve a flawed UI just because it exists. Do not create two-row mobile menus, repeated logos, arbitrary oversized heroes, nested selection buttons, accidental unequal sections, decorative metric cards, duplicate counts, unexplained horizontal scroll, or tiny controls. Do not hide useful context merely to look clean. Do not invent data, remove required functionality or normalize rejected screenshots as golden references.
