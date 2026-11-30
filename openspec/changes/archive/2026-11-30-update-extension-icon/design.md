# Design

## Context

The manifest names the Extensions-list icon as `media/icon.png`, and the manifest test requires a PNG of exactly 128 by 128 pixels. The supplied logo is `new-icon.png`: a 1280 by 1280 image that is really a JPEG (no transparency) with a near-white background and a wide margin; the logo occupies about 65% of the width and 43% of the height.

## Decisions

### Replace the file under its existing name
`media/icon.png` is replaced rather than the manifest pointed at a new file. The manifest, its test, the packaging-ignore test and the docs keep working unchanged. The previous icon is kept as `icon-previous.png` and the supplied image as `icon-source.jpg`.

### Crop before scaling
Scaled whole, the logo would fill under two thirds of a 128 pixel square and look small in the Extensions list. The image is cropped to a square around the logo and wordmark with a margin of 6% on each side, then scaled to 128 by 128 with Lanczos resampling. The mark alone (without "mittr") was compared and rejected: the wordmark is part of the logo and stays readable at this size.

### Keep the near-white background
The supplied image has no transparency, and the Extensions list and Marketplace page show the icon on light and dark backgrounds alike. The icon keeps its own near-white square, which reads on both. A transparent version needs a vector or transparent source and is out of scope.

### Keep the Activity Bar icon
`media/mittr.svg` stays. A view container icon is drawn in the theme's icon color from a single-color shape; a two-color raster logo would not follow the theme.

### Keep the originals out of the package
`icon-previous.png` and `icon-source.jpg` are listed in `.vscodeignore` so the `.vsix` carries only the icon it uses (the source image alone is about 100 KB).

## Risks

- At 128 pixels the "mittr" wordmark is small; it stays legible in the Extensions list (checked at the final size).
- A different logo file or a transparent one would need the crop redone from `icon-source.jpg`.
