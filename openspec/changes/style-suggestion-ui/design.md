# Design

## Context

See proposal.md — Why. The current suggestion bar (`apps/webview-ui/src/components/SuggestionBar.tsx`) uses basic button styling with minimal visual feedback. The provider picker (`TopDropdown.tsx`) has more polished interactions with proper hover states, spacing, and visual hierarchy. The suggestion bar needs to match this quality level to create a cohesive user experience.

Current state:
- Suggestion buttons use basic `--vscode-button-secondaryBackground` with simple hover
- No animations on appearance or dismissal
- Minimal spacing (6px gap)
- No visual polish compared to the provider picker's dropdown options

## Goals / Non-Goals

**Goals:**
- Enhance suggestion buttons with hover effects matching the provider picker's quality
- Add smooth animations for appearance and dismissal (fade-in/fade-out or slide)
- Improve spacing and layout for better visual hierarchy
- Maintain all existing functionality (keyboard navigation, screen reader support, dismiss button)
- Ensure the suggestion bar follows the editor theme consistently

**Non-Goals:**
- Changing the suggestion logic or when suggestions appear
- Modifying the provider picker or other UI components
- Adding new features beyond visual polish
- Changing the accessibility behavior

## Decisions

### Decision 1: Animation approach
**Options considered:**
1. CSS transitions with opacity and transform
2. CSS animations with keyframes
3. JavaScript-driven animations (framer-motion, etc.)

**Chosen:** CSS transitions with opacity and transform

**Rationale:** 
- Lightweight and performant
- No additional dependencies
- Works well with React's rendering model
- Respects `prefers-reduced-motion` automatically when using CSS
- Matches the existing codebase style (no animation libraries used)

### Decision 2: Hover effect implementation
**Options considered:**
1. Match the provider picker's exact hover styling (`--vscode-list-activeSelectionBackground`)
2. Use a subtle elevation/shadow effect
3. Use a border highlight effect

**Chosen:** Match the provider picker's hover styling using `--vscode-list-activeSelectionBackground`

**Rationale:**
- Consistency with existing UI patterns
- Leverages existing VS Code theme variables
- Provides clear visual feedback
- No custom color values needed

### Decision 3: Spacing and layout
**Options considered:**
1. Increase gap from 6px to 8px
2. Add padding to buttons (8px 10px instead of 6px 8px)
3. Add border-radius to match dropdown options (4px instead of 6px)

**Chosen:** All three options combined

**Rationale:**
- 8px gap provides better visual separation
- 8px 10px padding matches the dropdown option padding
- 4px border-radius matches the dropdown option border-radius
- Creates visual consistency across interactive elements

### Decision 4: Animation timing
**Options considered:**
1. Fast animations (150ms)
2. Medium animations (200-250ms)
3. Slow animations (300ms+)

**Chosen:** 200ms for both appearance and dismissal

**Rationale:**
- 200ms is fast enough to feel responsive
- Slow enough to be noticeable and smooth
- Matches common UI animation standards
- Not too slow that it feels sluggish

## Risks / Trade-offs

**Risk:** Animations might interfere with rapid typing or state changes
→ **Mitigation:** Use CSS transitions that can be interrupted gracefully; ensure animations don't block user interaction

**Risk:** Increased spacing might cause layout issues at narrow widths
→ **Mitigation:** Test at sidebar width (320px) and ensure wrapping still works correctly

**Risk:** Hover effects might not work well with all VS Code themes
→ **Mitigation:** Use existing VS Code theme variables that are already tested across themes

**Trade-off:** More visual polish might increase bundle size slightly
→ **Mitigation:** Using CSS only (no new dependencies), so impact is minimal

## Migration Plan

1. Update CSS styles in `apps/webview-ui/src/styles.css`
2. Test across different VS Code themes
3. Test at various widths (sidebar, full width)
4. Verify animations work smoothly
5. No rollback strategy needed — this is a pure visual enhancement with no breaking changes

## Open Questions

None — all decisions are straightforward visual enhancements with clear rationale.