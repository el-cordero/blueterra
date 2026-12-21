# Build a stack of terrain metrics

Computes selected metrics and returns them as a named raster stack.

## Usage

``` r
derive_metric_stack(
  x,
  metrics = "default",
  scales = NULL,
  units = c("degrees", "radians"),
  neighbors = 8,
  positive_depth = NULL,
  filename = "",
  overwrite = FALSE,
  progress = TRUE
)
```

## Arguments

- x:

  A raster-like object accepted by
  [`as_bathy()`](https://el-cordero.github.io/blueterra/reference/as_bathy.md).

- metrics:

  Character vector of metrics, or `"default"`.

- scales:

  Optional BPI/TPI window sizes used when multiscale BPI is requested.

- units:

  Slope and aspect units, `"degrees"` or `"radians"`.

- neighbors:

  Neighborhood passed to
  [`terra::terrain()`](https://rspatial.github.io/terra/reference/terrain.html).

- positive_depth:

  Optional logical giving the input sign convention. `TRUE` means larger
  values are deeper (positive-down depth). Metrics that depend on the
  sign of the surface (aspect, northness, eastness, hillshade, TPI, BPI,
  and curvature) are then computed on the negated raster, so they follow
  the usual elevation convention: aspect faces downslope, hillshade
  shows the seafloor relief, and positive BPI marks crests. The `bathy`
  layer is returned as supplied. `FALSE` or `NULL` use the raster as
  stored.

- filename:

  Optional output raster path.

- overwrite:

  Logical. Allow overwriting `filename`.

- progress:

  Logical. Reserved for long-running workflows.

## Value

A
[`terra::SpatRaster`](https://rspatial.github.io/terra/reference/SpatRaster-class.html).

## Details

`"default"` currently expands to bathymetry, slope, aspect, northness,
eastness, hillshade, roughness, TRI, fine (3 x 3) BPI, broad (11 x 11)
BPI, curvature, and surface-area ratio. All metrics are derived locally
from the supplied raster.

TPI is not in the default stack because the 3 x 3 BPI, which includes
the focal cell, equals 8/9 of `terra`'s eight-neighbour TPI: the two
layers are perfectly correlated and would be counted twice in PCA or
other multivariate summaries. Request `"tpi"` explicitly when it is
needed. Roughness and TRI are also strongly correlated on most surfaces;
check
[`terrain_correlation()`](https://el-cordero.github.io/blueterra/reference/terrain_correlation.md)
before using both as predictors.

`"multiscale_bpi"` is an alias of `"bpi"`; each metric is computed once
even if it is requested more than once.

## See also

[`derive_terrain()`](https://el-cordero.github.io/blueterra/reference/derive_terrain.md)

## Examples

``` r
bathy <- read_bathy(blueterra_example("bathy"))
derive_metric_stack(bathy, metrics = "default")
#> class       : SpatRaster
#> size        : 90, 190, 12  (nrow, ncol, nlyr)
#> resolution  : 19.98372, 19.98372  (x, y)
#> extent      : 134960.3, 138757.2, 204151.7, 205950.2  (xmin, xmax, ymin, ymax)
#> coord. ref. : NAD83 / Puerto Rico & Virgin Is. (EPSG:32161)
#> sources     : laparguera_slope_bathy.tif
#>               memory (11 layers)
#> varnames    : laparguera_slope_bathy
#>               laparguera_slope_bathy
#>               laparguera_slope_bathy
#>               laparguera_slope_bathy
#>               laparguera_slope_bathy
#>               ...
#> names       :       bathy, slope_deg, aspect_deg, northness,  eastness, hillshade, ...
#> min values  : -427.298889,  0.053986,   1.268198,        -1, -0.999884, -0.402363, ...
#> max values  :  -15.878815, 71.446951, 359.559683,   0.99997,  0.999856,     0.749, ...
```
