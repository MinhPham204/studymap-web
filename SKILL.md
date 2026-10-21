---
name: memap-frontend-design
description: >
  Apply MeMap frontend visual conventions when planning, building or reviewing
  its UI: use existing theme tokens, typography and phase-specific states.
  For MeMap/StudyMap app screens; does not authorize a redesign or feature implementation.
---

# MeMap frontend design

Read [AGENTS.md](AGENTS.md) for working rules and [DESIGN.md](DESIGN.md) for the maintained design reference. Read only the relevant component/source and task/change; do not copy a second palette into this skill.

- Confirm whether the request is review, documentation or implementation. A design review or guide update does not authorize changing CSS, TSX, routes, API behavior or feature state.
- Use `src/index.css` as the current theme/font implementation: semantic light/dark variables, primary/accent/ink/status palettes, DM Sans and Instrument Serif display. Use [docs/palette.md](docs/palette.md) for color routing. Legacy App.css/JS-config values are compatibility context, not a competing design system.
- Preserve component-local conventions and authored node/rich-text formatting. Prefer existing shared primitives after checking their actual semantics/accessibility; do not assume legacy components are already compliant.
- For a feature task, map required UI states from its OpenSpec specs/contracts and DESIGN's phase table. Keep pending grading, opened/completed, optional/required, version/allocation and private/public contexts distinct where relevant.
- Do not choose business thresholds or policies from visual design. D01–D15 remain open until confirmed; phase plans describe targets, not verified current functionality.
- Reuse appropriate loading/error/empty/save and permission patterns; check keyboard/focus, long content, responsive behavior and selected color contrast when UI is actually changed.
- For documentation-only work, verify references/token names and report limits without generating fake screenshots or changing runtime files to fit prose.
- Report actual checks and evidence following [VERIFICATION.md](../docs/codex/VERIFICATION.md). Findings do not become automatic refactoring requests; preserve the user's scope and existing authorization.

This file is the existing frontend-root skill reference, explicitly linked from AGENTS. Its location alone does not imply automatic skill discovery; it is not a replacement for the installed OpenSpec skills.
