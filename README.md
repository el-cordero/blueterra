
# blueterra

<!-- badges: start -->

[![R-CMD-check](https://github.com/el-cordero/blueterra/actions/workflows/R-CMD-check.yaml/badge.svg)](https://github.com/el-cordero/blueterra/actions/workflows/R-CMD-check.yaml)
[![CRAN
status](https://www.r-pkg.org/badges/version/blueterra)](https://CRAN.R-project.org/package=blueterra)
[![License:
MIT](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/el-cordero/blueterra/blob/main/LICENSE.md)
<!-- badges: end -->

<p class="bt-lead">
blueterra computes terrain metrics from bathymetry rasters and
summarizes them by zone, depth band, transect, and isobath corridor.
</p>

It reads any raster that terra can open. The examples use multibeam
bathymetry from two sites on the shelf margin off La Parguera, Puerto
Rico.

<figure class="bt-hero">
<img src="man/figures/study-area-pr-southwest-shelf-margin.png" alt="Hillshaded bathymetry of the southwest Puerto Rico shelf margin, with the El Hoyo and Hole-in-the-Wall sampling rectangles and close-ups of each site." />
<figcaption>
The example sites, El Hoyo and Hole-in-the-Wall, on the shelf margin
southwest of Puerto Rico. Depths run from about 15 m on the shelf to 430
m on the slope.
</figcaption>
</figure>

## Installation

``` r
install.packages("blueterra")
```

The development version is on GitHub:

``` r
# install.packages("pak")
pak::pak("el-cordero/blueterra")
```

## Example

Slope, rugosity, and bathymetric position inside the Hole-in-the-Wall
sampling rectangle:

``` r
library(blueterra)

bathy <- read_bathy(blueterra_example("hitw"))
sites <- terra::vect(blueterra_example("sampling_rectangles"))
hitw <- sites[sites$site_id == "hitw", ]

prepared <- prepare_bathy(bathy, depth_range = c(-220, -25), smooth = TRUE)
metrics <- derive_terrain(prepared, metrics = c("slope", "rugosity", "bpi"))
names(metrics)
#> [1] "slope_deg"        "rugosity_vrm_3x3" "bpi_3x3"          "bpi_11x11"

summary <- summarize_terrain(metrics, hitw, fun = c("mean", "sd"))
summary[, c("site_name", "slope_deg_mean", "rugosity_vrm_3x3_mean", "bpi_3x3_mean")]
#> # A tibble: 1 × 4
#>   site_name        slope_deg_mean rugosity_vrm_3x3_mean bpi_3x3_mean
#>   <chr>                     <dbl>                 <dbl>        <dbl>
#> 1 Hole-in-the-Wall           50.9               0.00558      0.00568
```

<div class="bt-caution">

**Check the depth sign.** The example rasters store depth as negative
elevation, so deeper water is more negative. If your raster stores
positive depth, pass `positive_depth = TRUE` to `derive_terrain()` so
that aspect, hillshade, and BPI follow the elevation convention.

</div>

## What it covers

| Task                          | Main functions                                                            |
|:------------------------------|:--------------------------------------------------------------------------|
| Read and check rasters        | `read_bathy()`, `validate_bathy()`, `check_bathy_crs()`                   |
| Prepare a surface             | `prepare_bathy()`, `smooth_bathy()`, `depth_filter()`                     |
| Terrain metrics               | `derive_terrain()`, `derive_slope()`, `derive_bpi()`, `derive_rugosity()` |
| Group metrics by process      | `assign_process_groups()`, `summarize_process_groups()`                   |
| Transects and cross-sections  | `make_transects()`, `sample_transects()`, `plot_cross_sections()`         |
| Isobath corridors             | `make_isobath_corridors()`, `summarize_isobath_terrain()`                 |
| Zone and depth-band summaries | `summarize_terrain()`, `summarize_depth_bands()`                          |
| Exploratory analysis          | `terrain_pca()`, `terrain_correlation()`, `terrain_effect_size()`         |

The [articles](https://el-cordero.github.io/blueterra/articles/) work
through each task with the example sites, starting with [Get
started](https://el-cordero.github.io/blueterra/articles/blueterra.html).

## Related package

[bluertopo](https://el-cordero.github.io/bluer-topo/) downloads NOAA
BlueTopo bathymetry for US waters and opens it as a terra raster, ready
for blueterra.

## Citation

``` r
citation("blueterra")
```
