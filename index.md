# Terrain metrics for the seafloor

![](dive/poster.jpg)

0 m

1.  [Surface](#top)
2.  [Slope](#slope)
3.  [Position](#bpi)
4.  [Isobaths](#isobaths)
5.  [Transects](#transects)
6.  [Zones](#zones)

blueterra is an R package that measures the shape of the seabed from a
bathymetry raster: how steep it is, how rough, what stands up from its
surroundings and what sits below them.

`install.packages("blueterra")`Copy

[Get
started](https://el-cordero.github.io/blueterra/articles/blueterra.md)
[All
functions](https://el-cordero.github.io/blueterra/reference/index.md)

This is Hole-in-the-Wall, on the shelf edge off La Parguera, Puerto
Rico, drawn at true scale from the raster that ships with the package.
Scroll to go down it, from 17 to 269 metres.

## How steep is it?

    derive_slope(bathy)

The shelf is nearly flat. Then the bottom drops away: slope reaches 84
degrees on the wall, and 9% of this raster is steeper than 60.

0°90°

Point at the wall to read depth and metrics from the raster.

## What stands above its surroundings?

    derive_bpi(bathy, window = 11)

Bathymetric position compares each cell with its neighbourhood. The lip
of the drop-off comes out as a crest, up to 37 m above the local mean.
The foot of the wall comes out as a hollow.

HollowCrest

## What happens along one depth?

    make_isobath_corridors(
      bathy,
      depths = c(-50, -80, -120),
      width = 5
    )

Each band is every cell within 5 m, on the map, of the 50, 80 or 120 m
isobath. On the bench at 80 m that is a 10 m range of depths. On the
cliff at 120 m the same 5 m runs from 90 to 164 m, which a flat map
never shows you.

## What does it look like side-on?

    make_transects(
      zone, spacing = 60, angle = 90
    ) |>
      sample_transects(bathy, n = 76)

![](data:image/svg+xml;base64,PHN2ZyBpZD0icHJvZmlsZSIgdmlld2JveD0iMCAwIDQ0MCAyMzAiIHJvbGU9ImltZyIgYXJpYS1sYWJlbD0iRGVwdGggcHJvZmlsZXMgYWxvbmcgZml2ZSB0cmFuc2VjdHMsIGZyb20gdGhlIHNoZWxmIGF0IDE3IG1ldHJlcyB0byB0aGUgZm9vdCBvZiB0aGUgd2FsbCBhdCAyNjkgbWV0cmVzLiI+PC9zdmc+)

Five transects from the shelf to the base of the wall, at true scale.

## How do two sites compare?

    summarize_terrain(
      metrics, sites,
      fun = c("mean", "max")
    )

| Site             | Depth (m) | Mean slope | Max slope |
|------------------|-----------|------------|-----------|
| Hole-in-the-Wall | 17 to 269 | 30.5°      | 84.0°     |
| El Hoyo          | 19 to 269 | 25.3°      | 81.7°     |

Summaries come back as tibbles, by polygon, depth band, corridor or
process group, ready for a model.
