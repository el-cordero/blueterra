# Changelog

## blueterra 0.3.0

CRAN release: 2026-12-21

### Behaviour changes

- `positive_depth = TRUE` in
  [`derive_terrain()`](https://el-cordero.github.io/blueterra/reference/derive_terrain.md)
  and
  [`derive_metric_stack()`](https://el-cordero.github.io/blueterra/reference/derive_metric_stack.md)
  now takes effect. It was accepted but ignored, so aspect, northness,
  eastness, and hillshade were reversed for positive-depth rasters.
  Metrics that depend on the sign of the surface (aspect, northness,
  eastness, hillshade, TPI, BPI, curvature) are now computed on the
  negated raster; the `bathy` layer is returned as supplied.
- The `"default"` metric stack no longer includes `tpi`. The 3 x 3 BPI,
  which includes the focal cell, equals 8/9 of TPI, so the two layers
  were perfectly correlated and double-counted in PCA. Add `"tpi"` to
  `metrics` to keep it.
- [`set_depth_positive()`](https://el-cordero.github.io/blueterra/reference/depth_filter.md),
  [`set_depth_negative()`](https://el-cordero.github.io/blueterra/reference/depth_filter.md),
  and `positive_depth = TRUE` in
  [`depth_filter()`](https://el-cordero.github.io/blueterra/reference/depth_filter.md),
  [`summarize_depth_bands()`](https://el-cordero.github.io/blueterra/reference/summarize_depth_bands.md),
  and
  [`prepare_bathy()`](https://el-cordero.github.io/blueterra/reference/prepare_bathy.md)
  no longer take absolute values, which folded land above the datum into
  the seafloor (+3 m became a depth of 3 m). They now negate the raster
  when its convention differs from the requested one. The convention is
  inferred when all values share a sign; a raster with both signs needs
  the new `input_convention` argument (`"elevation"` or `"depth"`) and
  otherwise gives an error.
- [`sample_transects()`](https://el-cordero.github.io/blueterra/reference/sample_transects.md)
  and
  [`extract_cross_sections()`](https://el-cordero.github.io/blueterra/reference/sample_transects.md)
  now sample multi-part transects, such as those clipped by a concave
  zone, only along their parts; points in the gaps are dropped and a new
  `part` column is returned. Previously the first and last vertices were
  joined, so samples were taken outside the zone. Bent lines are now
  sampled along their vertices rather than along the chord.

### Bug fixes

- `%||%` is now imported from rlang. The package used it without
  defining or importing it, so plotting,
  [`summarize_cross_sections()`](https://el-cordero.github.io/blueterra/reference/summarize_cross_sections.md),
  and
  [`plot_depth_profile()`](https://el-cordero.github.io/blueterra/reference/plot_depth_profile.md)
  failed on R versions before 4.4.0, although `DESCRIPTION` declares R
  \>= 4.1.
- [`balance_samples()`](https://el-cordero.github.io/blueterra/reference/balance_samples.md)
  returned wrong rows for groups with a single row, because
  [`sample()`](https://rdrr.io/r/base/sample.html) on a single index k
  draws from 1:k.
- [`derive_curvature()`](https://el-cordero.github.io/blueterra/reference/derive_slope.md)
  no longer returns `NA` when only a diagonal neighbour, which carries
  no weight in the four-neighbour index, is missing.
- [`balance_samples()`](https://el-cordero.github.io/blueterra/reference/balance_samples.md)
  and
  [`sample_terrain_cells()`](https://el-cordero.github.io/blueterra/reference/sample_terrain_cells.md)
  now apply `seed` to the call only and leave the session’s
  random-number state unchanged (withr is a new dependency).
- Requesting both `"bpi"` and `"multiscale_bpi"`, or any metric twice,
  in
  [`derive_metric_stack()`](https://el-cordero.github.io/blueterra/reference/derive_metric_stack.md)
  no longer produces duplicate layers.
- `citation("blueterra")` now reports the package title and installed
  version.
- Rewrote the README and website. The “Visual proof” article is now the
  “Figure gallery”.

## blueterra 0.2.0

- Corrected map-unit annular BPI kernels to use independent x and y cell
  dimensions, and require a projected CRS for radii expressed in map
  units.
- Made normalized BPI return `NA` for zero-variance or unavailable focal
  neighborhoods rather than an accidental `NaN`.
- Made `exact = TRUE` polygon summaries coverage-fraction weighted for
  mean, population standard deviation, median, sum, and effective cell
  count; single-layer exact summaries now preserve the raster layer
  name.
- Corrected polygon summaries and isobath-corridor extraction for
  vectors with no attribute table by assigning stable zone identifiers.
- Added transect orientation-resultant metadata and documented its use
  as a concentration indicator for surface-derived directions.
- Recorded corridor buffer distance, nominal full width, and independent
  overlap policy in corridor outputs.
- Added regression tests for annular BPI geometry and CRS handling, zero
  variance, focal support, known spatial summaries, transect geometry
  and reliability, isobath corridors, custom-layer geometry, and
  unmatched metric catalog entries.

## blueterra 0.1.0

CRAN release: 2026-07-19

- Initial development version.
- Added raster input, validation, preparation, terrain metrics, process
  groups, transects, isobath corridors, summaries, modeling helpers,
  plotting helpers, synthetic example data, tests, README, and
  vignettes.
- Added reduced real bathymetry examples from the southwest Puerto Rico
  shelf margin near La Parguera, Puerto Rico, plus sampling rectangles.
- Improved hillshade-supported terrain maps, site-location
  documentation, and scientific examples for README, vignettes, and
  visual proof.
- Added surface-oriented transect defaults, richer cross-section and PCA
  plots, citation metadata, and custom metric/process-group extension
  helpers.
