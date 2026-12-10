# Design

## Context

The manifest names `media/mittr.svg` as the Activity Bar icon. VS Code draws a view container icon from a single-color shape in the theme's icon color, so a two-color raster logo cannot be used. The committed SVG (from 18 Nov) is the old speech bubble. The Extensions-list icon is already the new logo.

## Decisions

### Draw the mark from measured geometry, not a raw trace
A first version traced the contour of `media/icon-source.jpg` with marching squares. In the Activity Bar it showed jagged edges and a stray notch from the speed lines. The mark is now built from straight lines and circular arcs whose centers, radii and stem positions were measured on the source image (the two arches of the "m" and the hook of the "j"), then scaled into a 24 by 24 box. Two paths are used: the "m", and the "j" with its gap from the "m" kept. Arcs stay smooth at any size and the file is under 500 bytes.

### Mark only, no speed lines, dots or wordmark
At 24 pixels the thin speed lines, the dots and the "mittr" text turn into smudges. The "mj" mark is what stays recognizable, and it is the part that makes the logo unique. Keeping the mark only also lets it fill the icon area. The mark is cropped to its own bounds and centered.

### Fill instead of stroke
The shape is a filled outline, so the file uses `fill="currentColor"`. It carries no hard-coded color, script, image or style, as before.

### Keep file name and manifest
`media/mittr.svg` keeps its name, so the manifest, the packaging rules and the packaging test stay unchanged.

## Risks

- The shapes are an approximation of the logo drawn by measurement; they were checked in a real Activity Bar in a dark and a light theme and read clearly in both.
- A future change of the logo needs the mark measured and drawn again from the new source image.
