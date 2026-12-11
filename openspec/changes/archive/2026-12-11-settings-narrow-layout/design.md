# Design

## Context

See proposal.md for why. What exists now, all in `apps/webview-ui`:

- `App.tsx` renders the top bar as: the Settings button, the `h1` title, then a `topbar-actions` group holding History and New chat.
- `.setting-line` (a name and its control on one row) is `display: flex; justify-content: space-between` with no wrapping, so a control that is wider than the room left is pushed past the right edge. This is what cuts off the Sign out button and the Mittr server select at 170 px.
- The Model group embeds `ModelControls`, whose `.model-controls` fieldset is `display: flex; flex-wrap: nowrap` inside `.composer-controls .model-controls`, and the same rule is not scoped to the composer for the page. Inside the page the fieldset is also a `fieldset`, which has a browser default `min-inline-size: min-content` that stops it shrinking.
- The message box controls are one flex row, `.composer-controls`, with `justify-content: space-between` and no wrap: the first child (Mode picker and the model controls) and the Send button. Both sides have a minimum width (the model field and `.send` has `min-width: 64px`), so below about 320 px the row is wider than the box and the items overlap.
- Tests: `styles.test.ts` checks the CSS text, `App.test.tsx` checks the top bar order, and `packages/cli/src/test/browser.e2e.test.ts` opens the web page in a real Chrome at 320 and 400 px and asserts nothing sticks out.

## Goals / Non-Goals

**Goals:**
- The gear sits in the right-hand group before History.
- At 170 px, the top bar, the message box controls and the Settings page show every control fully, with no overlap and no sideways scroll.
- The 170 px behaviour is checked automatically in a real browser, and by eye in the editor.

**Non-Goals:**
- A redesign of the composer or the Settings page. Only wrapping rules change.
- Making the History list and approval cards fit 170 px. They keep their current 320 px guarantee.
- Changing any behaviour, message, or setting.

## Decisions

### 1. Move the gear by moving the element, not by styling

The Settings button moves into `topbar-actions`, before History. Alternative: keep it first in the DOM and reorder with CSS `order`. Rejected: tab order and the DOM order would disagree, and the existing keyboard scenario is about tab order. The test that reads the buttons in order changes to expect History's neighbour: `Settings, History, New chat`, with the title heading before them.

### 2. Wrap, rather than shrink or hide

At 170 px there is about 140 px of room inside the page's padding. A control with its own minimum width cannot be squeezed into that, and hiding a control or its label would break the spec's "every control reachable". So rows and controls wrap:

- `.setting-line` gets `flex-wrap: wrap`, so the control drops below its name when it does not fit. The name and control both get `min-width: 0` and the name may take the whole line first.
- Selects and text inputs in a row get `max-width: 100%` so a wide one is cut inside its own box and not the page.
- The Model group's `ModelControls` gets `flex-wrap: wrap` on the page. The message box keeps its single-line look at wide widths: the existing `nowrap` rule there is replaced by a wrap rule that only takes effect when the row does not fit.
- The message box row `.composer-controls` gets `flex-wrap: wrap` and `row-gap`, with the first child allowed to take the full line, so Send drops to its own line under Mode and Model when they do not fit. Send keeps its width and is aligned to the end of its line.

Alternative: a media query at 200 px that switches to a column layout. Rejected: it fixes the numbers we measured but not a width in between, and wrapping needs no breakpoint.

### 3. Do not touch the 360 px media block

`@media (max-width: 360px)` already tightens padding. It stays. The new rules are not inside it because they must work at any width where the content does not fit, not only at or under 360 px. The styles test that checks the block continues to pass.

### 4. Check it in a real browser, at the real width

The existing browser suite already measures overflow with an element-by-element check but cannot see overlap (an element that sits on top of another still lies inside the window). A new assertion adds an overlap check for the controls of the message box (no two of Mode, Provider, Model and Send have intersecting rectangles) and the existing sticking-out check, at 170 px, for the empty chat. The Settings page is a feature of the editor, not of the web page (`features.settings` is false for `mittr serve`), so the page cannot be opened in that suite. Its 170 px check is done in the editor and recorded in tasks.md. Alternative: a jsdom test. Rejected: jsdom has no layout, so it cannot tell whether anything overlaps.

## Risks / Trade-offs

- Wrapping makes the page taller at narrow widths, so more scrolling. The page already scrolls vertically.
- `flex-wrap` on `.composer-controls` changes how the box looks between about 200 and 320 px: Send may now sit on its own line where before it overlapped. That is the intended fix; wide widths are unchanged and checked by the existing "wide layout is unchanged" test.
- The 170 px number is VS Code's own minimum for a sidebar. If a future version lowers it, the page is still fine at the old number but is not checked below it.
