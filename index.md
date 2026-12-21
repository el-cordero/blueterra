# blueterra

blueterra computes terrain metrics from bathymetry rasters and
summarizes them by zone, depth band, transect, and isobath corridor.

It reads any raster that terra can open. The examples use multibeam
bathymetry from two sites on the shelf margin off La Parguera, Puerto
Rico.

![Hillshaded bathymetry of the southwest Puerto Rico shelf margin, with
the El Hoyo and Hole-in-the-Wall sampling rectangles and close-ups of
each site.](reference/figures/study-area-pr-southwest-shelf-margin.png)

The example sites, El Hoyo and Hole-in-the-Wall, on the shelf margin
southwest of Puerto Rico. Depths run from about 15 m on the shelf to 430
m on the slope.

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

**Check the depth sign.** The example rasters store depth as negative
elevation, so deeper water is more negative. If your raster stores
positive depth, pass `positive_depth = TRUE` to
[`derive_terrain()`](https://el-cordero.github.io/blueterra/reference/derive_terrain.md)
so that aspect, hillshade, and BPI follow the elevation convention.

## What it covers

| Task | Main functions |
|:---|:---|
| Read and check rasters | [`read_bathy()`](https://el-cordero.github.io/blueterra/reference/read_bathy.md), [`validate_bathy()`](https://el-cordero.github.io/blueterra/reference/validate_bathy.md), [`check_bathy_crs()`](https://el-cordero.github.io/blueterra/reference/check_bathy_crs.md) |
| Prepare a surface | [`prepare_bathy()`](https://el-cordero.github.io/blueterra/reference/prepare_bathy.md), [`smooth_bathy()`](https://el-cordero.github.io/blueterra/reference/smooth_bathy.md), [`depth_filter()`](https://el-cordero.github.io/blueterra/reference/depth_filter.md) |
| Terrain metrics | [`derive_terrain()`](https://el-cordero.github.io/blueterra/reference/derive_terrain.md), [`derive_slope()`](https://el-cordero.github.io/blueterra/reference/derive_slope.md), [`derive_bpi()`](https://el-cordero.github.io/blueterra/reference/derive_bpi.md), [`derive_rugosity()`](https://el-cordero.github.io/blueterra/reference/derive_slope.md) |
| Group metrics by process | [`assign_process_groups()`](https://el-cordero.github.io/blueterra/reference/assign_process_groups.md), [`summarize_process_groups()`](https://el-cordero.github.io/blueterra/reference/summarize_process_groups.md) |
| Transects and cross-sections | [`make_transects()`](https://el-cordero.github.io/blueterra/reference/make_transects.md), [`sample_transects()`](https://el-cordero.github.io/blueterra/reference/sample_transects.md), [`plot_cross_sections()`](https://el-cordero.github.io/blueterra/reference/plot_cross_sections.md) |
| Isobath corridors | [`make_isobath_corridors()`](https://el-cordero.github.io/blueterra/reference/make_isobath_corridors.md), [`summarize_isobath_terrain()`](https://el-cordero.github.io/blueterra/reference/summarize_isobath_terrain.md) |
| Zone and depth-band summaries | [`summarize_terrain()`](https://el-cordero.github.io/blueterra/reference/summarize_terrain.md), [`summarize_depth_bands()`](https://el-cordero.github.io/blueterra/reference/summarize_depth_bands.md) |
| Exploratory analysis | [`terrain_pca()`](https://el-cordero.github.io/blueterra/reference/terrain_pca.md), [`terrain_correlation()`](https://el-cordero.github.io/blueterra/reference/terrain_correlation.md), [`terrain_effect_size()`](https://el-cordero.github.io/blueterra/reference/terrain_effect_size.md) |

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
