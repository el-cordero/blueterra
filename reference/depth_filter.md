# Filter or convert bathymetric depth values

Keeps raster values within a depth or elevation range, or explicitly
changes sign convention.

## Usage

``` r
depth_filter(
  x,
  depth_range,
  positive_depth = NULL,
  filename = "",
  overwrite = FALSE,
  input_convention = NULL
)

invert_depth(x, filename = "", overwrite = FALSE)

set_depth_positive(
  x,
  filename = "",
  overwrite = FALSE,
  input_convention = NULL
)

set_depth_negative(
  x,
  filename = "",
  overwrite = FALSE,
  input_convention = NULL
)
```

## Arguments

- x:

  A raster-like object accepted by
  [`as_bathy()`](https://el-cordero.github.io/blueterra/reference/as_bathy.md).

- depth_range:

  Numeric length-two retained range.

- positive_depth:

  Optional logical. If `TRUE`, `depth_range` is given as positive depths
  and each cell is compared with its positive depth. If `FALSE` or
  `NULL`, filtering is applied to the stored raster values.

- filename:

  Optional output raster path.

- overwrite:

  Logical. Allow overwriting `filename`.

- input_convention:

  Optional sign convention of `x`: `"elevation"` when negative values
  are below the vertical datum (land, if present, is positive), or
  `"depth"` when positive values are depths (land, if present, is
  negative). When `NULL`, the convention is inferred from the value
  range: a raster with no positive values is treated as elevation and
  one with no negative values as depth. A raster with both signs, such
  as topobathymetry that includes land, requires an explicit value.

## Value

A
[`terra::SpatRaster`](https://rspatial.github.io/terra/reference/SpatRaster-class.html).

## Details

`depth_filter()` does not flip signs. Use `set_depth_positive()`,
`set_depth_negative()`, or `invert_depth()` for explicit sign changes.

`set_depth_positive()` and `set_depth_negative()` negate the raster when
its convention differs from the requested one and otherwise return it
unchanged. They do not take absolute values: in a raster that includes
land, a cell 3 m above the datum becomes a depth of -3, not 3, so land
is not folded into the seafloor.

## See also

[`check_bathy_units()`](https://el-cordero.github.io/blueterra/reference/check_bathy_units.md)

## Examples

``` r
bathy <- read_bathy(blueterra_example("bathy"))
depth_filter(bathy, c(-80, -30))
#> class       : SpatRaster
#> size        : 62, 189, 1  (nrow, ncol, nlyr)
#> resolution  : 19.98372, 19.98372  (x, y)
#> extent      : 134960.3, 138737.2, 204551.3, 205790.3  (xmin, xmax, ymin, ymax)
#> coord. ref. : NAD83 / Puerto Rico & Virgin Is. (EPSG:32161)
#> source(s)   : memory
#> varname     : laparguera_slope_bathy
#> name        :    bathy_m
#> min value   : -79.972115
#> max value   : -30.007963
set_depth_positive(bathy)
#> class       : SpatRaster
#> size        : 90, 190, 1  (nrow, ncol, nlyr)
#> resolution  : 19.98372, 19.98372  (x, y)
#> extent      : 134960.3, 138757.2, 204151.7, 205950.2  (xmin, xmax, ymin, ymax)
#> coord. ref. : NAD83 / Puerto Rico & Virgin Is. (EPSG:32161)
#> source(s)   : memory
#> varname     : laparguera_slope_bathy
#> name        :    bathy_m
#> min value   :  15.878815
#> max value   : 427.298889
```
