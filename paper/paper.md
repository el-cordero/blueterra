---
title: 'blueterra: An R package for geomorphometric analysis of bathymetry'
tags:
  - R
  - bathymetry
  - geomorphometry
  - seafloor mapping
  - marine geology
authors:
  - name: Elvin Cordero
    orcid: 0009-0003-8025-283X
    corresponding: true
    affiliation: "1, 2"
  - name: Clark E. Sherman
    orcid: 0000-0003-0758-7900
    affiliation: 2
  - name: Richard Appeldoorn
    orcid: 0000-0003-2179-7496
    affiliation: 2
affiliations:
  - name: Exponent, Inc., Pasadena, CA, USA
    index: 1
  - name: Department of Marine Sciences, University of Puerto Rico–Mayagüez, Mayagüez, PR, USA
    index: 2
date: 24 December 2026
bibliography: paper.bib
---

# Summary

Bathymetric grids are used to describe the shape of the seafloor through terrain attributes such as slope, aspect, roughness, and position relative to the surrounding seabed. These attributes support geomorphological interpretation, benthic habitat mapping, and studies of how marine organisms are distributed across submerged landscapes [@wilson2007; @lecours2016; @misiuk2024]. `blueterra` is an R package that derives terrain attributes from bathymetric rasters and summarizes them over the sampling units used in marine surveys, including polygons, depth bands, transects, and corridors along isobaths. It uses the `terra` package for raster and vector processing [@terra] and returns standard spatial objects and data frames that can be passed to other R packages for mapping, statistics, and modeling.

# Statement of need

Marine geomorphometry applies quantitative terrain analysis to the seafloor and is widely used in habitat mapping and in the study of shelf and slope environments [@lecours2016; @brown2011; @misiuk2024]. Terrain attributes are sensitive to grid resolution, analysis scale, algorithm, and artefacts in the source bathymetry, and the settings used to calculate them should be reported with the results [@dolan2014; @lecours2017; @misiuk2021; @mena2024]. Field observations are commonly collected at stations, along transects, or at fixed depths, so terrain must be extracted over the same units before it can be compared with biological or sedimentological data. In mesophotic coral ecosystems, for example, surveys are often conducted along isobaths on insular slopes where gradient and substrate change over tens of meters [@locker2010; @sherman2010; @sherman2016].

`blueterra` is intended for marine geologists, benthic ecologists, and habitat mappers who work in R and need to relate seafloor terrain to surveys of this kind. The package covers the sequence from preparing a bathymetric grid and deriving terrain attributes to sampling, summarizing, and comparing them among sites. Settings that affect interpretation, such as neighborhood size, transect orientation, and corridor width, are retained in the names or attributes of the outputs.

# State of the field

Several established tools support terrain analysis of bathymetry. `MultiscaleDTM` calculates slope, aspect, curvature, roughness, and relative position in R over a range of window sizes and shapes, including methods based on fitted surfaces [@ilich2023]. Benthic Terrain Modeler introduced widely used workflows for bathymetric position, rugosity, and benthic zone classification in ArcGIS [@lundblad2006; @walbridge2018]. WhiteboxTools provides an extensive library of geomorphometric and hydrological algorithms that can be called from R through the `whitebox` package [@lindsay2016; @whitebox], and `Geomorphometry.jl` provides terrain analysis in Julia [@pronk2026]. `marmap` imports, plots, and analyzes bathymetric data in R, with functions for depth profiles and least-cost paths [@pante2013].

`blueterra` complements these tools by connecting terrain attributes to marine sampling designs. It generates transects oriented from the aspect of the seabed, builds corridors around isobaths, and summarizes attributes by zone, depth band, and corridor. Attributes calculated with other software can be added to a `blueterra` raster stack when their grids match, so multiscale attributes from `MultiscaleDTM` or hydrological attributes from WhiteboxTools can be sampled and compared in the same workflow. We developed these functions as a separate package because they depend on vector sampling geometry and depth conventions that fall outside the scope of packages dedicated to the calculation of terrain attributes.

# Software design

The package is organized around the `SpatRaster` and `SpatVector` classes of `terra`, and its functions follow the stages of a typical analysis (\autoref{tab:components}). Slope, aspect, the topographic position index (TPI), the terrain ruggedness index (TRI), and roughness are calculated by `terra`, while attributes that `terra` does not provide are implemented in `blueterra` (\autoref{tab:attributes}). The package therefore relies on established raster algorithms wherever they are available.

| Stage | Main functions | Output |
|:-----------------|:-----------------------------------------|:-----------------------|
| Preparation | `read_bathy()`, `validate_bathy()`, `prepare_bathy()` | Raster with checked units and projection |
| Terrain attributes | `derive_terrain()`, `derive_bpi()`, `add_metric_layers()` | Multilayer raster |
| Sampling geometry | `make_transects()`, `make_isobath_corridors()` | Vector features with their settings |
| Summaries | `summarize_terrain_by_zone()`, `summarize_depth_bands()`, `summarize_isobath_terrain()`, `sample_transects()` | Data frames |
| Comparison | `terrain_effect_size()`, `terrain_pca()`, `terrain_correlation()` | Data frames and model objects |
| Display | `plot_metric()`, `plot_transects()`, `plot_depth_profile()` | `ggplot2` figures |

Table: Main components of `blueterra`. \label{tab:components}

Bathymetry may be stored as negative elevation or as positive depth, and the convention affects both aspect and the interpretation of position indices. Functions that derive a set of attributes therefore accept a `positive_depth` argument, and conversion functions require the convention to be stated when a grid contains both land and seafloor. BPI windows can be defined in cells or as inner and outer radii in map units, the latter requiring a projected coordinate reference system. Transects are oriented along the slope-weighted mean aspect of a polygon, and the mean resultant length of the aspect distribution is returned as a measure of directional consistency. Isobath corridors are created with a specified buffer distance, which is stored with each feature because adjacent corridors can overlap on steep slopes. Zonal summaries can weight each cell by the fraction of its area inside a polygon using `exactextractr` [@exactextractr].

| Attribute | Definition | Window | Source |
|:--------------------|:----------------------------------|:-------|:-------------------------|
| Slope | Gradient of the surface | 3 × 3 | `terra` [@horn1981] |
| Northness, eastness | Cosine and sine of aspect | 3 × 3 | `terra` [@horn1981] |
| TPI | Cell minus mean of eight neighbors | 3 × 3 | `terra` [@wilson2007] |
| TRI | Mean absolute difference from eight neighbors | 3 × 3 | `terra` [@wilson2007] |
| Roughness | Maximum minus minimum | 3 × 3 | `terra` [@wilson2007] |
| Bathymetric position index (BPI) | Cell minus mean of a square or annular window | Set by user | `blueterra` [@lundblad2006] |
| Vector ruggedness measure (VRM) | Dispersion of surface normal vectors | Set by user | `blueterra` [@sappington2007] |
| Surface area ratio | Reciprocal of the cosine of slope | 3 × 3 | `blueterra` |
| Laplacian | Sum of four adjacent cells minus four times the cell | 3 × 3 | `blueterra` |

Table: Terrain attributes calculated by `blueterra`, with the size of the calculation window in cells. \label{tab:attributes}

Automated tests compare terrain attributes with analytical surfaces of known slope and aspect, verify transect spacing and corridor width on synthetic ramps, and cover depth conventions and missing values. The tests are run on Linux, macOS, and Windows whenever the source code changes.

# Example application

We illustrate the package at Hole-in-the-Wall and El Hoyo, two mesophotic reef sites with contrasting geomorphology on the shelf margin off La Parguera, Puerto Rico [@sherman2010; @sherman2016]. Bathymetry with a cell size of 4\ m was obtained from the BlueTopo product of the National Oceanic and Atmospheric Administration (NOAA) with the `bluertopo` package [@bluertopo]. Across the shelf margin, the shelf break is expressed as a narrow zone of steep slopes and high ruggedness, with positive BPI along its upper edge and negative BPI at its base (\autoref{fig:metrics}).

Transects spaced 10\ m apart and corridors extending 5\ m on either side of the 30, 50, 70, and 100\ m isobaths were generated within the sampling rectangle of each site (\autoref{fig:sampling}). The mean aspect was 175° at Hole-in-the-Wall and 134° at El Hoyo, with resultant lengths of 0.90 and 0.97. Mean slope was higher at Hole-in-the-Wall along every isobath, and the difference was greatest at 30\ m, where it was 60.6° compared with 16.8° at El Hoyo (\autoref{tab:isobaths}).

![Terrain attributes of the shelf margin off La Parguera, Puerto Rico, derived with `blueterra`. (a) Elevation with the 30, 50, 70, and 100 m isobaths in white, (b) slope, (c) eastness, (d) TRI, (e) VRM, and (f) BPI calculated in an annulus from 20 to 100 m. Boxes mark the sampling rectangles at Hole-in-the-Wall (HW) and El Hoyo (EH). Coordinates are in kilometers, NAD83(2011) / UTM zone 19N. Bathymetry is from NOAA BlueTopo tile BH54S4ZB, file dated 17 November 2025.\label{fig:metrics}](figures/terrain-metrics.png){ width=96% }

|Site|Isobath (m)|Cells|Slope (°)|TRI (m)|VRM|BPI (m)|
|:--|--:|--:|--:|--:|--:|--:|
|HW|30|204|60.6 (11.7)|6.83 (3.09)|0.089 (0.076)|21.6 (8.2)|
||50|213|47.9 (8.5)|4.05 (2.66)|0.034 (0.083)|16.2 (5.2)|
||70|193|41.8 (7.2)|2.99 (0.92)|0.010 (0.011)|19.6 (4.7)|
||100|219|68.9 (18.9)|15.31 (9.99)|0.051 (0.033)|23.5 (16.9)|
|EH|30|181|16.8 (2.1)|0.90 (0.12)|0.001 (0.001)|8.8 (0.5)|
||50|195|37.4 (5.6)|2.38 (0.50)|0.005 (0.003)|3.9 (2.2)|
||70|191|36.1 (6.5)|2.28 (0.58)|0.004 (0.003)|−4.4 (1.2)|
||100|212|58.7 (16.2)|8.06 (6.84)|0.050 (0.030)|34.6 (9.7)|

Table: Mean and standard deviation (in parentheses) of terrain attributes within the isobath corridors at Hole-in-the-Wall (HW) and El Hoyo (EH). \label{tab:isobaths}

![Sampling geometry and derived summaries. (a, b) Sampling rectangles (black), every fifth transect (white), and isobath corridors (yellow) at each site. (c) Mean depth profiles, with shading for the range among 29 transects at each site, aligned at the 30 m isobath. (d) Slope within the corridors, with boxes showing the median and interquartile range and whiskers extending to 1.5 times that range. Colors in (d) are as in (c).\label{fig:sampling}](figures/terrain-workflow.png){ width=90% }

Cells between 30 and 100\ m were then compared between the sites (\autoref{fig:comparison}). Terrain at Hole-in-the-Wall was steeper and more rugged, whereas aspect at El Hoyo had a stronger eastward component. The first two principal components accounted for 77.8% of the variance and separated most cells of the two sites. These results are consistent with earlier field descriptions of the sites [@sherman2010] and with the detailed analysis in the associated study [@cordero_csr].

![Comparison of terrain between 30 and 100 m depth at Hole-in-the-Wall (1,360 cells) and El Hoyo (2,919 cells). (a) Standardized mean difference in each attribute. (b) Scores and loadings of the first two principal components, with TRI and VRM log transformed.\label{fig:comparison}](figures/site-comparison.png){ width=92% }

# Research impact statement

`blueterra` was developed alongside a study of geomorphic controls on mesophotic reefs off southwest Puerto Rico that has been accepted for publication in *Continental Shelf Research* [@cordero_csr]. Version 0.3.0 reproduces nine local terrain layers generated for that study, comprising slope, aspect, TPI, TRI, roughness, VRM, the Laplacian, and BPI at two scales. After accounting for the sign convention used for BPI in the study, differences did not exceed 1.5 × 10^−5^ in the units of each layer across more than 1.2 million cells per layer. The package has been available on CRAN since July 2026 and was downloaded 1,791 times from the RStudio mirror between 1 July and 22 December 2026, a total that includes automated installations [@cranlogs]. Its documentation website contains worked examples for terrain attributes, transects, isobath corridors, and external layers.

# Limitations

The current version of `blueterra` calculates most attributes in a 3 × 3 window, which describes relief at the scale of the input grid. Future versions will allow the window size to be modified for each attribute. In the meantime, multiscale attributes can be calculated with `MultiscaleDTM` [@ilich2023] and added to a `blueterra` raster stack. Planned upgrades will also refine the Laplacian, which currently depends on cell size, following established definitions of surface curvature [@minar2020], and the surface area ratio, which is currently approximated from slope. As with any terrain analysis, the results reflect the resolution and quality of the source bathymetry [@lecours2017], and comparisons among neighboring cells are best treated as descriptive because the cells are spatially autocorrelated. Terrain attributes are most informative when they are interpreted together with observations of currents, sediment, or habitat.

# AI usage disclosure

Claude Opus 5.6 (Anthropic) was used for code review, code and documentation updates, figure preparation, and drafting and editing of the manuscript. The authors reviewed, edited, and validated the AI-assisted material.

# Acknowledgements

E.C. developed the software and led the analysis and manuscript. C.E.S. and R.A. contributed to the conceptual development of the work and advised on its direction. We thank the Department of Marine Sciences at the University of Puerto Rico–Mayagüez for logistical and academic support and SeaMount Geospatial Labs for computing resources and technical assistance. BlueTopo data were provided by the NOAA Office of Coast Survey.

# References
