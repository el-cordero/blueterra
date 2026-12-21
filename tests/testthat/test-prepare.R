test_that("depth sign handling is explicit", {
  bathy <- example_bathy()
  positive <- set_depth_positive(bathy)
  negative <- set_depth_negative(positive)
  expect_true(terra::minmax(positive)[1] >= 0)
  expect_true(terra::minmax(negative)[2] <= 0)
  expect_true(terra::all.equal(invert_depth(positive), negative))
})

test_that("preparation helpers crop, filter, smooth, and write in tempdir", {
  bathy <- example_bathy()
  cropped <- crop_bathy(bathy, terra::ext(50, 250, 50, 250))
  expect_lt(terra::ncell(cropped), terra::ncell(bathy))
  filtered <- depth_filter(bathy, c(-80, -30))
  expect_s4_class(filtered, "SpatRaster")
  smoothed <- smooth_bathy(bathy, window = 3)
  expect_s4_class(smoothed, "SpatRaster")
  out <- file.path(tempdir(), "prepared_bathy.tif")
  prepared <- prepare_bathy(
    bathy,
    depth_range = c(-80, -30),
    smooth = TRUE,
    filename = out,
    overwrite = TRUE
  )
  expect_true(file.exists(out))
  expect_s4_class(prepared, "SpatRaster")
})

test_that("mask, resample, and project helpers work", {
  bathy <- example_bathy()
  zones <- example_zones()
  masked <- mask_bathy(bathy, zones[1, ])
  expect_s4_class(masked, "SpatRaster")
  template <- terra::aggregate(bathy, fact = 2)
  resampled <- resample_bathy(bathy, template)
  expect_equal(terra::ncell(resampled), terra::ncell(template))
  projected <- project_bathy(template, terra::crs(bathy))
  expect_s4_class(projected, "SpatRaster")
})

test_that("sign conversion negates instead of folding land into depth", {
  topobathy <- terra::rast(nrows = 1, ncols = 5, xmin = 0, xmax = 5, ymin = 0, ymax = 1, crs = "EPSG:32619")
  terra::values(topobathy) <- c(-10, -5, 0, 3, 6)

  expect_error(set_depth_positive(topobathy), "input_convention")
  expect_error(set_depth_negative(topobathy), "input_convention")
  expect_equal(
    as.vector(terra::values(set_depth_positive(topobathy, input_convention = "elevation"))),
    c(10, 5, 0, -3, -6)
  )
  expect_equal(
    as.vector(terra::values(set_depth_positive(topobathy, input_convention = "depth"))),
    c(-10, -5, 0, 3, 6)
  )
  expect_equal(
    as.vector(terra::values(set_depth_negative(topobathy, input_convention = "depth"))),
    c(10, 5, 0, -3, -6)
  )
  expect_error(set_depth_positive(topobathy, input_convention = "up"), "input_convention")

  # Single-sign rasters are inferred, as before.
  bathy <- example_bathy()
  expect_true(terra::all.equal(set_depth_positive(bathy), -bathy))
  expect_true(terra::all.equal(set_depth_positive(-bathy), -bathy))
})

test_that("positive-depth filtering and bands do not count land as depth", {
  topobathy <- terra::rast(nrows = 1, ncols = 6, xmin = 0, xmax = 6, ymin = 0, ymax = 1, crs = "EPSG:32619")
  terra::values(topobathy) <- c(-12, -8, -4, 4, 8, 12)

  expect_error(depth_filter(topobathy, c(5, 10), positive_depth = TRUE), "input_convention")
  kept <- depth_filter(topobathy, c(5, 10), positive_depth = TRUE, input_convention = "elevation")
  kept_values <- terra::values(kept, mat = FALSE)
  expect_equal(kept_values[is.finite(kept_values)], -8)

  bands <- summarize_depth_bands(
    topobathy,
    breaks = c(0, 10, 20),
    positive_depth = TRUE,
    fun = "count",
    input_convention = "elevation"
  )
  expect_equal(bands$n_cells, c(2L, 1L))

  prepared <- prepare_bathy(topobathy, positive_depth = TRUE, input_convention = "elevation")
  expect_equal(as.vector(terra::values(prepared)), c(12, 8, 4, -4, -8, -12))
})
