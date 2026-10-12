---
description: 'Use when choosing fonts, writing CSS typography, applying font-family classes, or styling text in UI components or educational content. Covers the Memap two-font system: Nunito for UI and Noto Serif for educational content.'
applyTo: ['src/**/*.tsx', 'src/**/*.css']
---

# Memap Typography Guidelines

## Font System Overview

Memap uses a two-font system. Both fonts are loaded from Google Fonts in `src/index.css`.

| Font           | Role                                                                                                 | Tailwind Class        | CSS value              |
| -------------- | ---------------------------------------------------------------------------------------------------- | --------------------- | ---------------------- |
| **Nunito**     | Default UI font — all navigation, buttons, forms, cards, dashboards                                  | `font-sans` (default) | `"Nunito", sans-serif` |
| **Noto Serif** | Educational content — quiz content, learning material, roadmap topic descriptions, assignment bodies | `font-serif`          | `"Noto Serif", serif`  |

> `font-sans` (Nunito) is globally applied via `body { @apply font-sans; }` in `src/index.css`. You do **not** need to add it explicitly unless overriding a serif context.

## When to Use Each Font

### Use `font-sans` (Nunito) for:

- Navigation, headers, sidebars, footers
- Buttons, labels, badges, tags
- Form inputs, dropdowns, modals
- Dashboard, stats, cards
- Error pages and loading screens

### Use `font-serif` (Noto Serif) for:

- Quiz question text and answer options (`MultiChoiceQuizPage`, `QuizQuestionsPage`)
- Learning material body text (`src/features/learning/`)
- Roadmap node descriptions shown in reading/study context
- Assignment instructions and submission preview (`src/features/assignment/`)
- Any long-form educational prose the user reads as a student

## Usage Examples

```tsx
// UI component — Nunito (default, no class needed)
<button className="px-4 py-2 text-sm font-medium">Start Quiz</button>

// Educational content — Noto Serif
<p className="font-serif text-base leading-relaxed text-gray-700">
  What is the time complexity of binary search?
</p>

// Educational heading — Noto Serif
<h2 className="font-serif text-xl font-semibold text-gray-900">
  Introduction to Algorithms
</h2>

// Mixed: UI wrapper + educational body
<div className="rounded-xl bg-white p-6">
  <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Question 1</span>
  <p className="mt-2 font-serif text-lg text-gray-800 leading-relaxed">
    Explain the concept of dynamic programming.
  </p>
</div>
```

## Rules

- **Never** use raw `font-family` inline styles. Always use `font-sans` or `font-serif` Tailwind classes.
- **Never** reference `Inter` — it has been replaced by Nunito as the default sans font.
- UI chrome (nav, buttons, metadata labels) stays `font-sans` even inside educational pages.
- Educational question/body text, descriptions, and long-form content use `font-serif`.
- Use `leading-relaxed` or `leading-loose` with `font-serif` for comfortable reading line height.
- Font weight with Nunito: prefer `font-medium` (500) for labels, `font-semibold` (600) for headings.
- Font weight with Noto Serif: prefer `font-normal` (400) for body, `font-semibold` (600) for section headings.
