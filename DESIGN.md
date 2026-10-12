# AI Graphic Design Platform | obello

## Overview

**Product:** AI Graphic Design Platform | obello
**URL:** https://www.obello.com/
**Surface type:** marketing
**Audience:** Business decision-makers and potential customers
**Brand character:** Conversion-focused marketing presence with a rich, diverse color palette and 5 typefaces.

### Design Principles

- Consistency over novelty — reuse existing patterns before inventing new ones.
- Token-driven — every visual decision references a token, not a magic number.
- Accessible by default — compliance is a baseline, not a feature.

## Colors

| Token | Value | Role |
|-------|-------|------|
| --text-color | `#161616` | Text Primary |
| --text-gray | `#8F8F8F` | Text Secondary |
| color-7 | `#F2F2F2` | Background |
| color-6 | `#D4D4D4` | Surface |
| color-3 | `#8C8C8C` | Text Secondary |
| color-2 | `#E53838` | Accent |
| color-5 | `#ABABAB` | Background Dark |
| color-8 | `#FFFF00` | Text Light |
| color-9 | `#FFFFFF` | Text Light |

## Typography

**Font stack:** Matter, -apple-system, Helvetica, system-ui, Times New Roman

| Level | Size | Usage |
|-------|------|-------|
| text-xs | 8px | Captions, metadata |
| text-sm | 10px | Labels, secondary text |
| text-base | 14px | Body text (default) |
| text-lg | 16px | Subheadings, emphasis |
| text-xl | 20px | Section headings |
| text-2xl | 24px | Section headings |
| text-3xl | 48px | Section headings |

**Weight scale:** 400 · 500 · 600
**Line heights:** 55.968px · 18.2px · 16.8px · 26px · 31.2px · 19.2px · 24px · 36px · 12px · 10px · 22.5px

## Spacing

**Base unit:** 8px

`space-1: 1px` · `space-2: 8px` · `space-3: 10px` · `space-4: 14px` · `space-5: 16px` · `space-6: 20px` · `space-7: 24px` · `space-8: 28px` · `space-9: 40px` · `space-10: 50px` · `space-11: 64px` · `space-12: 80px` · `space-13: 128px` · `space-14: 143px` · `space-15: 160px`

## Shapes

**Border radius:** `radius-sm: 8px` · `radius-md: 14px`

## Elevation

_None detected._

## Motion

- **duration-fast:** `all`
- **duration-fast:** `none`
- **duration-base:** `opacity 0.3s, transform 0.3s`
- **duration-base:** `opacity 0.3s cubic-bezier(0.19, 1, 0.22, 1)`
- **duration-slow:** `background 0.5s cubic-bezier(0.19, 1, 0.22, 1)`
- **duration-slow:** `0.66s cubic-bezier(0.19, 1, 0.22, 1)`
- **duration-slow:** `opacity 0.66s cubic-bezier(0.19, 1, 0.22, 1), transform 0.66s cubic-bezier(0.19, 1, 0.22, 1)`
- **duration-slow:** `1s cubic-bezier(0.19, 1, 0.22, 1)`
- **duration-slow:** `2s cubic-bezier(0.19, 1, 0.22, 1) forwards Header_topbar__5CWkR`

## Components

- **Buttons:** 42 detected
- **Links:** 76 detected
- **Inputs:** 9 detected
- **Navigation:** 3 elements
- **Lists:** 16 detected
- **Images:** 123 detected

## Do's and Don'ts

### Do

- Reference tokens by name, not raw values — agents and developers should use `color.text.primary`, not `#171717`.
- Define all interactive states: default, hover, focus-visible, active, disabled.
- Use the spacing scale for all padding, margin, and gap values.
- Write content in sentence case. Reserve ALL CAPS for acronyms only.
- Test every component at the smallest and largest breakpoint before shipping.

### Don't

- Do not introduce colors outside the extracted palette.
- Do not use arbitrary spacing values — stick to the scale.
- Do not mix border-radius values. Pin to the detected set (8px, 14px).
- Do not use full-uppercase text for body or paragraph content.
- Do not nest interactive elements (e.g. buttons inside links).
- Do not ship components without defining hover, focus-visible, and disabled states.

## Writing Tone

Concise, confident, implementation-focused. Avoid filler preambles.

## Authoring Workflow

When creating or updating a component guideline for this system, follow this sequence:

1. **State the intent** — one sentence on what the component does and why it exists.
2. **Map tokens** — list every color, spacing, typography, and radius token the component uses. No raw values.
3. **Define anatomy** — break the component into named parts (container, label, icon, etc.) with their token assignments.
4. **Specify states** — document every state: default, hover, focus-visible, active, disabled, loading, error, empty.
5. **Describe interactions** — keyboard, pointer, and touch behavior, including edge cases (long content, overflow, truncation).
6. **Add accessibility criteria** — write testable pass/fail checks (e.g. "focus ring must be visible at 3:1 contrast").
7. **List anti-patterns** — concrete examples of misuse with a brief explanation of why each is wrong.
8. **Close with a QA checklist** — a mechanical list of verifiable items (see Definition of Done below).

## Required Output Structure

Every component guideline produced from this system must contain these sections, in order:

1. Overview — purpose, when to use, when not to use.
2. Tokens and foundations — all referenced tokens from the tables above.
3. Anatomy and variants — named parts, variant matrix, responsive behavior.
4. States and interactions — full state table, keyboard/pointer/touch behavior.
5. Accessibility — ARIA attributes, contrast requirements, focus management, screen reader behavior.
6. Content guidelines — copy length, tone, capitalisation, placeholder text rules.
7. Anti-patterns — explicit examples of what not to build, with reasoning.

## Component Requirements

Every component built against this system must:

- Reference only tokens defined in the tables above — no hardcoded hex, px, or font values.
- Define all interactive states: default, hover, focus-visible, active, disabled, loading, error.
- Specify responsive behavior at the smallest and largest supported breakpoint.
- Handle edge cases: empty state, overflow / truncation, maximum content length.
- Include keyboard navigation (Tab, Enter, Escape, Arrow keys where applicable).
- Document ARIA roles, labels, and live-region behavior where relevant.
- Include known page component density: - **Buttons:** 42 detected
- **Links:** 76 detected
- **Inputs:** 9 detected
- **Navigation:** 3 elements
- **Lists:** 16 detected
- **Images:** 123 detected

## Definition of Done

A component is not complete until every item below is checked:

- Renders correctly in its default state (smoke test).
- All states documented and visually verified (hover, focus, disabled, loading, error, empty).
- All visual values use design tokens — zero hardcoded values.
- Keyboard navigation works without a pointer.
- No critical accessibility violations (contrast, ARIA, focus order).
- Tested at smallest and largest breakpoint.
- Anti-patterns section lists at least one concrete misuse example.
- Documentation covers purpose, usage, props/API, and limitations.
