---
description: 'Use when styling UI components, choosing colors, writing CSS, applying Tailwind classes, or reviewing color consistency. Covers the Memap color palette, CSS variables, and Tailwind color conventions.'
applyTo: ['src/**/*.tsx', 'src/**/*.css', 'src/**/*.ts']
---

# Memap Color Palette Guidelines

## Semantic CSS Variables

Defined in `src/App.css`. Always prefer these for shared surfaces, text, borders, and background gradients.

| Variable               | Value                | Usage                          |
| ---------------------- | -------------------- | ------------------------------ |
| `--text-primary`       | `#e8e8e8`            | Primary text on dark surfaces  |
| `--purely-white`       | `#ffffff`            | Pure white text or backgrounds |
| `--inside-card-bg`     | `hsl(217, 10%, 25%)` | Card / panel backgrounds       |
| `--background-primary` | `#1b1f23`            | Main page background           |
| `--border-color`       | `#032650`            | Borders and dividers           |
| `--linear-one`         | `#090b0c`            | Gradient start                 |
| `--linear-second`      | `#070e14`            | Gradient mid                   |
| `--linear-third`       | `#032650`            | Gradient end                   |

```css
/* Correct usage */
background-color: var(--background-primary);
color: var(--text-primary);
border: 1px solid var(--border-color);
```

## Tailwind Color Conventions

Use these established Tailwind utility classes for feature-level accents and state colors. Do NOT introduce new one-off hex values.

| Purpose                 | Class                                                                             |
| ----------------------- | --------------------------------------------------------------------------------- |
| Neutral surfaces / text | `gray-50`, `gray-100`, `gray-200`, `gray-500`, `gray-700`, `gray-800`, `gray-900` |
| Success / progress      | `green-50`, `green-100`, `green-600`, `green-700`                                 |
| Warning / in-progress   | `yellow-600`, `amber-50`, `amber-200`, `amber-700`                                |
| Info / links            | `blue-50`, `blue-600`                                                             |
| Accent / AI features    | `purple-500`, `purple-600`                                                        |
| Danger / destructive    | `red-50`, `red-100`, `red-600`, `red-700`                                         |
| Highlights              | `sky-500`, `cyan-400/80`                                                          |

## Rules

- **Prefer existing palette names** before adding new custom hex values.
- Use CSS variables (`var(--...)`) for shared surfaces, text, and gradients — never hard-code their hex equivalents inline.
- Use Tailwind classes for component-level state colors (hover, active, error, success).
- The ad-hoc dark surface color `#0a1628` is used in some legacy UI — prefer `--background-primary` or `gray-900` for new code.
- Do not mix `var(--...)` and inline hex for the same semantic role within a component.
