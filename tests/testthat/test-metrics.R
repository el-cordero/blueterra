test_that("terrain metric generation returns clean layers", {
  bathy <- example_bathy()
  terrain <- derive_terrain(bathy, metrics = "default")
  expect_s4_class(terrain, "SpatRaster")
  expect_true(all(c("slope_deg", "aspect_deg", "bpi_3x3", "bpi_11x11") %in% names(terrain)))
})

test_that("individual metrics calculate expected raster outputs", {
  bathy <- example_bathy()
  expect_s4_class(derive_slope(bathy), "SpatRaster")
  expect_s4_class(derive_aspect(bathy), "SpatRaster")
  northness <- derive_northness(bathy)
  eastness <- derive_eastness(bathy)
  expect_s4_class(northness, "SpatRaster")
  expect_s4_class(eastness, "SpatRaster")
  expect_true(all(c(terra::minmax(northness), terra::minmax(eastness)) <= 1, na.rm = TRUE))
  expect_s4_class(derive_hillshade(bathy), "SpatRaster")
  expect_s4_class(derive_rugosity(bathy), "SpatRaster")
  expect_s4_class(derive_roughness(bathy), "SpatRaster")
  expect_s4_class(derive_tri(bathy), "SpatRaster")
  expect_s4_class(derive_tpi(bathy), "SpatRaster")
  expect_s4_class(derive_curvature(bathy), "SpatRaster")
  expect_s4_class(derive_surface_area_ratio(bathy), "SpatRaster")
})

test_that("BPI and multiscale BPI are named predictably", {
  bathy <- example_bathy()
  bpi <- derive_bpi(bathy, window = 5)
  expect_equal(names(bpi), "bpi_5x5")
  multi <- derive_multiscale_bpi(bathy, windows = c(3, 7))
  expect_equal(names(multi), c("bpi_3x3", "bpi_7x7"))
})

test_that("the default stack omits TPI, which duplicates the 3 x 3 BPI", {
  bathy <- example_bathy()
  terrain <- derive_metric_stack(bathy, metrics = "default")
  expect_false("tpi" %in% names(terrain))
  expect_true("bpi_3x3" %in% names(terrain))

  # The 3 x 3 BPI including the focal cell is exactly 8/9 of TPI.
  pair <- derive_metric_stack(bathy, metrics = c("tpi", "bpi"), scales = 3)
  vals <- stats::na.omit(as.data.frame(pair))
  expect_equal(vals$bpi_3x3, vals$tpi * 8 / 9, tolerance = 1e-8)
})

test_that("bpi and multiscale_bpi are computed once", {
  bathy <- example_bathy()
  terrain <- derive_metric_stack(bathy, metrics = c("bpi", "multiscale_bpi", "slope", "slope"))
  expect_equal(names(terrain), c("bpi_3x3", "bpi_11x11", "slope_deg"))
})

test_that("positive_depth makes sign-dependent metrics follow the elevation convention", {
  elevation <- example_bathy()
  depth <- -elevation
  metrics <- c("bathy", "slope", "aspect", "northness", "hillshade", "tpi", "bpi", "curvature")

  from_elevation <- derive_metric_stack(elevation, metrics = metrics)
  from_depth <- derive_metric_stack(depth, metrics = metrics, positive_depth = TRUE)

  expect_true(terra::all.equal(from_depth[["bathy"]], depth))
  for (layer in setdiff(names(from_elevation), "bathy")) {
    expect_true(
      terra::all.equal(from_depth[[layer]], from_elevation[[layer]], tolerance = 1e-8),
      info = layer
    )
  }

  ignored <- derive_metric_stack(depth, metrics = "northness")
  expect_false(isTRUE(terra::all.equal(ignored, from_elevation[["northness"]])))
  expect_error(derive_metric_stack(depth, metrics = "slope", positive_depth = "yes"), "positive_depth")
})

test_that("curvature ignores missing diagonal neighbours, which carry no weight", {
  r <- terra::rast(nrows = 5, ncols = 5, xmin = 0, xmax = 5, ymin = 0, ymax = 5, crs = "EPSG:32619")
  terra::values(r) <- c(3, 1, 4, 1, 5, 9, 2, 6, 5, 3, 5, 8, 9, 7, 9, 3, 2, 3, 8, 4, 6, 2, 6, 4, 3)
  with_gap <- r
  with_gap[1, 1] <- NA

  full <- derive_curvature(r)
  gapped <- derive_curvature(with_gap)
  # Cell (2, 2): up 1 + down 8 + left 9 + right 6 - 4 * 2 = 16.
  expect_equal(full[2, 2][[1]], 16)
  expect_equal(gapped[2, 2][[1]], 16)
  expect_true(is.na(gapped[1, 1][[1]]))
})
