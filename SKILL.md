---
name: design-system-ai-graphic-design-platform-obello
description: >
  Apply the AI Graphic Design Platform | obello design system when building or updating UI.
  Use when creating components, choosing colors or typography,
  or reviewing designs for marketing interfaces.
---

# AI Graphic Design Platform | obello — Design System Skill

## When to Use

- Building new UI components for AI Graphic Design Platform | obello.
- Reviewing or updating existing component styles.
- Choosing colors, typography, or spacing for marketing pages.
- Checking designs against the extracted token set.

## Context

- **Product:** AI Graphic Design Platform | obello — https://www.obello.com/
- **Surface:** marketing
- **Audience:** Business decision-makers and potential customers
- **Character:** Conversion-focused marketing presence with a rich, diverse color palette and 5 typefaces.

## Tokens

### Colors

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

### Typography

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

### Spacing

**Base unit:** 8px

`space-1: 1px` · `space-2: 8px` · `space-3: 10px` · `space-4: 14px` · `space-5: 16px` · `space-6: 20px` · `space-7: 24px` · `space-8: 28px` · `space-9: 40px` · `space-10: 50px` · `space-11: 64px` · `space-12: 80px` · `space-13: 128px` · `space-14: 143px` · `space-15: 160px`

### Shapes

**Border radius:** `radius-sm: 8px` · `radius-md: 14px`

### Elevation

_None detected._

### Motion

- **duration-fast:** `all`
- **duration-fast:** `none`
- **duration-base:** `opacity 0.3s, transform 0.3s`
- **duration-base:** `opacity 0.3s cubic-bezier(0.19, 1, 0.22, 1)`
- **duration-slow:** `background 0.5s cubic-bezier(0.19, 1, 0.22, 1)`
- **duration-slow:** `0.66s cubic-bezier(0.19, 1, 0.22, 1)`
- **duration-slow:** `opacity 0.66s cubic-bezier(0.19, 1, 0.22, 1), transform 0.66s cubic-bezier(0.19, 1, 0.22, 1)`
- **duration-slow:** `1s cubic-bezier(0.19, 1, 0.22, 1)`
- **duration-slow:** `2s cubic-bezier(0.19, 1, 0.22, 1) forwards Header_topbar__5CWkR`

## Component Inventory

- **Buttons:** 42 detected
- **Links:** 76 detected
- **Inputs:** 9 detected
- **Navigation:** 3 elements
- **Lists:** 16 detected
- **Images:** 123 detected

## Constraints

### Always

- Use tokens from the tables above — do not introduce new values.
- Include hover, focus-visible, and disabled states for interactive elements.
- Follow the 8px spacing grid.
- Meet WCAG 2.2 AA contrast minimums.

### Never

- Do not introduce colors outside the extracted palette.
- Do not use arbitrary spacing values — stick to the scale.
- Do not mix border-radius values. Pin to the detected set (8px, 14px).
- Do not use full-uppercase text for body or paragraph content.
- Do not nest interactive elements (e.g. buttons inside links).
- Do not ship components without defining hover, focus-visible, and disabled states.

## Tone

Concise, confident, implementation-focused. Avoid filler preambles.

## Authoring Workflow

When creating or documenting a component for this system:

1. State intent — one sentence on purpose.
2. Map tokens — list every token the component uses.
3. Define anatomy — named parts with token assignments.
4. Specify states — default, hover, focus-visible, active, disabled, loading, error, empty.
5. Describe interactions — keyboard, pointer, touch, edge cases.
6. Add a11y criteria — testable pass/fail checks.
7. List anti-patterns — concrete misuse examples.
8. Close with the Definition of Done checklist.

## Output Structure

Component guidelines must contain, in order:

1. Overview (purpose, when to use, when not to use)
2. Tokens and foundations
3. Anatomy, variants, responsive behavior
4. States and interactions
5. Accessibility (ARIA, contrast, focus, screen reader)
6. Content guidelines (copy rules, tone)
7. Anti-patterns with reasoning

## Component Requirements

- Reference only tokens from the tables above.
- Define all states: default, hover, focus-visible, active, disabled, loading, error.
- Handle edge cases: empty, overflow, truncation, max content.
- Include keyboard navigation behavior.
- Document ARIA roles and labels.

## Definition of Done

- Default state renders (smoke test).
- All states visually verified.
- Zero hardcoded visual values — tokens only.
- Keyboard navigation works without pointer.
- No critical a11y violations.
- Tested at min and max breakpoint.
- At least one anti-pattern documented.
- Purpose, usage, and limitations documented.
