# Design

## Context

The manifest names `media/mittr.svg` as the Activity Bar icon. VS Code draws a view container icon from a single-color shape in the theme's icon color, so a two-color raster logo cannot be used. The committed SVG (from 18 Nov) is the old speech bubble. The Extensions-list icon is already the new logo.

## Decisions

### Trace the committed source instead of redrawing by hand
The SVG is traced from `media/icon-source.jpg`, which is already in the repository, so anyone can regenerate it. The red channel of the logo is thresholded (the dark navy mark is dark, the light blue parts are not) and the contour is extracted with marching squares, simplified and scaled into a 24 by 24 box. The result is one filled path with the `evenodd` rule so the counters of the "m" stay open.

### Mark only, no speed lines, dots or wordmark
At 24 pixels the thin speed lines, the dots and the "mittr" text turn into smudges. The "mj" mark is what stays recognizable, and it is the part that makes the logo unique. Keeping the mark only also lets it fill the icon area. The mark is cropped to its own bounds and centered.

### Fill instead of stroke
The traced shape is a filled outline, so the file uses `fill="currentColor"`. It carries no hard-coded color, script, image or style, as before.

### Keep file name and manifest
`media/mittr.svg` keeps its name, so the manifest, the packaging rules and the packaging test stay unchanged.

## Risks

- The tracing is polygonal; at 24 pixels the corners are not visible, and the check at 24, 48 and 96 pixels looked clean.
- A future change of the logo needs the trace redone from the new source image.
