#' Derive bathymetric terrain metrics
#'
#' @description
#' Computes one or more terrain metrics from a user-supplied bathymetric or
#' elevation raster.
#'
#' @param x A raster-like object accepted by [as_bathy()].
#' @param metrics Character vector of metrics, or `"default"`.
#' @param scales Optional BPI/TPI window sizes used when multiscale BPI is
#'   requested.
#' @param units Slope and aspect units, `"degrees"` or `"radians"`.
#' @param neighbors Neighborhood passed to `terra::terrain()`.
#' @param positive_depth Optional logical giving the input sign convention.
#'   `TRUE` means larger values are deeper (positive-down depth). Metrics that
#'   depend on the sign of the surface (aspect, northness, eastness, hillshade,
#'   TPI, BPI, and curvature) are then computed on the negated raster, so they
#'   follow the usual elevation convention: aspect faces downslope, hillshade
#'   shows the seafloor relief, and positive BPI marks crests. The `bathy`
#'   layer is returned as supplied. `FALSE` or `NULL` use the raster as stored.
#' @param filename Optional output raster path.
#' @param overwrite Logical. Allow overwriting `filename`.
#' @param progress Logical. Reserved for long-running workflows.
#'
#' @return A `terra::SpatRaster` containing named metric layers.
#'
#' @details
#' Terrain metrics are scale-sensitive. Slope, curvature, rugosity, TPI, BPI,
#' roughness, and surface-area style metrics depend on grid resolution,
#' smoothing, and focal-window size. Use projected coordinate systems when
#' distances or slopes are interpreted in real linear units.
#'
#' @examples
#' bathy <- read_bathy(blueterra_example("bathy"))
#' terrain <- derive_terrain(bathy, metrics = c("slope", "aspect", "bpi"))
#' names(terrain)
#'
#' @seealso [derive_metric_stack()], [derive_bpi()], [metric_catalog()]
#' @export
derive_terrain <- function(
    x,
    metrics = "default",
    scales = NULL,
    units = c("degrees", "radians"),
    neighbors = 8,
    positive_depth = NULL,
    filename = "",
    overwrite = FALSE,
    progress = TRUE
) {
  derive_metric_stack(
    x = x,
    metrics = metrics,
    scales = scales,
    units = units,
    neighbors = neighbors,
    positive_depth = positive_depth,
    filename = filename,
    overwrite = overwrite,
    progress = progress
  )
}

#' Derive individual terrain metrics
#'
#' @description
#' Convenience wrappers around `terra` terrain functions and lightweight
#' geomorphometry formulas.
#'
#' @param x A raster-like object accepted by [as_bathy()].
#' @param units Units for slope or aspect: `"degrees"` or `"radians"`.
#' @param neighbors Neighborhood size passed to `terra::terrain()`.
#' @param angle Illumination angle for hillshade.
#' @param direction Illumination direction for hillshade.
#' @param window Odd integer focal-window size for local metrics.
#' @param filename Optional output raster path.
#' @param overwrite Logical. Allow overwriting `filename`.
#'
#' @return A single-layer `terra::SpatRaster`, except where documented
#' otherwise.
#'
#' @details
#' Functions preserve the input raster sign. For example, slope depends on the
#' magnitude of local gradients, while BPI/TPI interpretation depends on whether
#' the raster stores elevation-like values or positive depth.
#'
#' `derive_rugosity()` computes a vector-ruggedness-measure-style index from
#' local slope and aspect vectors. Its focal means use available derivative
#' cells, including partial focal support adjacent to a derivative boundary or
#' missing data, but the outermost cells can remain missing because slope and
#' aspect themselves require neighbouring elevation values.
#'
#' `derive_curvature()` computes a four-neighbor Laplacian-style index. It is
#' not plan, profile, mean, or Gaussian curvature, is not scaled by cell
#' dimensions, and is consequently strongly resolution-dependent.
#' `derive_surface_area_ratio()` is a slope-secant approximation, `1 / cos(slope)`,
#' rather than a triangulated or directly measured benthic surface area. It
#' clamps near-zero cosine values to avoid pathological ratios at extreme slopes.
#'
#' @examples
#' bathy <- read_bathy(blueterra_example("bathy"))
#' derive_slope(bathy)
#' derive_northness(bathy)
#'
#' @seealso [derive_terrain()], [derive_bpi()]
#' @export
derive_slope <- function(
    x,
    units = c("degrees", "radians"),
    neighbors = 8,
    filename = "",
    overwrite = FALSE
) {
  units <- match.arg(units)
  out <- terra::terrain(first_layer(x), v = "slope", unit = units, neighbors = neighbors)
  names(out) <- if (units == "degrees") "slope_deg" else "slope_rad"
  write_raster_if_requested(out, filename, overwrite)
}

#' @rdname derive_slope
#' @export
derive_aspect <- function(
    x,
    units = c("degrees", "radians"),
    neighbors = 8,
    filename = "",
    overwrite = FALSE
) {
  units <- match.arg(units)
  out <- terra::terrain(first_layer(x), v = "aspect", unit = units, neighbors = neighbors)
  names(out) <- if (units == "degrees") "aspect_deg" else "aspect_rad"
  write_raster_if_requested(out, filename, overwrite)
}

#' @rdname derive_slope
#' @export
derive_northness <- function(
    x,
    neighbors = 8,
    filename = "",
    overwrite = FALSE
) {
  aspect_rad <- derive_aspect(x, units = "radians", neighbors = neighbors)
  out <- cos(aspect_rad)
  names(out) <- "northness"
  write_raster_if_requested(out, filename, overwrite)
}

#' @rdname derive_slope
#' @export
derive_eastness <- function(
    x,
    neighbors = 8,
    filename = "",
    overwrite = FALSE
) {
  aspect_rad <- derive_aspect(x, units = "radians", neighbors = neighbors)
  out <- sin(aspect_rad)
  names(out) <- "eastness"
  write_raster_if_requested(out, filename, overwrite)
}

#' @rdname derive_slope
#' @export
derive_hillshade <- function(
    x,
    angle = 45,
    direction = 315,
    neighbors = 8,
    filename = "",
    overwrite = FALSE
) {
  slope <- derive_slope(x, units = "radians", neighbors = neighbors)
  aspect <- derive_aspect(x, units = "radians", neighbors = neighbors)
  out <- terra::shade(slope, aspect, angle = angle, direction = direction)
  if (terra::nlyr(out) > 1) {
    out <- mean(out)
  }
  names(out) <- "hillshade"
  write_raster_if_requested(out, filename, overwrite)
}

#' @rdname derive_slope
#' @export
derive_roughness <- function(x, filename = "", overwrite = FALSE) {
  out <- terra::terrain(first_layer(x), v = "roughness")
  names(out) <- "roughness"
  write_raster_if_requested(out, filename, overwrite)
}

#' @rdname derive_slope
#' @export
derive_tri <- function(x, filename = "", overwrite = FALSE) {
  out <- terra::terrain(first_layer(x), v = "TRI")
  names(out) <- "tri"
  write_raster_if_requested(out, filename, overwrite)
}

#' @rdname derive_slope
#' @export
derive_tpi <- function(x, filename = "", overwrite = FALSE) {
  out <- terra::terrain(first_layer(x), v = "TPI")
  names(out) <- "tpi"
  write_raster_if_requested(out, filename, overwrite)
}

#' @rdname derive_slope
#' @export
derive_rugosity <- function(
    x,
    window = 3,
    neighbors = 8,
    filename = "",
    overwrite = FALSE
) {
  window <- as.integer(window)
  if (length(window) != 1 || window < 3 || window %% 2 == 0) {
    bt_abort("`window` must be one odd integer greater than or equal to 3.")
  }
  slope <- derive_slope(x, units = "radians", neighbors = neighbors)
  aspect <- derive_aspect(x, units = "radians", neighbors = neighbors)
  dx <- sin(slope) * cos(aspect)
  dy <- sin(slope) * sin(aspect)
  dz <- cos(slope)
  w <- matrix(1, nrow = window, ncol = window)
  mdx <- terra::focal(dx, w = w, fun = mean, na.rm = TRUE, na.policy = "omit")
  mdy <- terra::focal(dy, w = w, fun = mean, na.rm = TRUE, na.policy = "omit")
  mdz <- terra::focal(dz, w = w, fun = mean, na.rm = TRUE, na.policy = "omit")
  out <- 1 - sqrt(mdx^2 + mdy^2 + mdz^2)
  out <- terra::clamp(out, lower = 0, upper = 1, values = TRUE)
  names(out) <- paste0("rugosity_vrm_", window, "x", window)
  write_raster_if_requested(out, filename, overwrite)
}

#' Derive bathymetric position index
#'
#' @description
#' Computes a local bathymetric position index from the difference between each
#' cell and its focal-neighborhood mean.
#'
#' @param x A raster-like object accepted by [as_bathy()].
#' @param inner_radius Optional inner radius for an annulus window in map units.
#' @param outer_radius Optional outer radius for an annulus window in map units.
#' @param window Optional odd integer square window size in cells.
#' @param scale Preset scale when `window` and `outer_radius` are not supplied.
#' @param normalize Logical. If `TRUE`, divide BPI by local focal standard
#'   deviation. Zero-variance or unavailable focal neighborhoods return `NA`.
#' @param filename Optional output raster path.
#' @param overwrite Logical. Allow overwriting `filename`.
#' @param ... Reserved for future extensions.
#'
#' @return A single-layer `terra::SpatRaster`.
#'
#' @details
#' The calculation is `cell value - focal mean`. Positive values therefore mean
#' higher-than-neighborhood values when the raster is elevation-like. For
#' positive-depth rasters, interpretation is reversed unless users convert the
#' sign convention first. Square windows are measured in cells and include the
#' focal cell. Annular windows are measured in map units, require a projected
#' CRS with linear units, and use separate x- and y-cell resolutions when cells
#' are not square. At raster edges and next to missing cells, BPI uses the
#' available cells in its partial focal support; a missing focal value remains
#' missing.
#'
#' Because the square window includes the focal cell, a 3 x 3 BPI equals 8/9
#' of [derive_tpi()], which compares each cell with its eight neighbours. Use
#' one or the other, not both, as predictors.
#'
#' @examples
#' bathy <- read_bathy(blueterra_example("bathy"))
#' derive_bpi(bathy, window = 5)
#'
#' @seealso [derive_multiscale_bpi()], [derive_tpi()]
#' @export
derive_bpi <- function(
    x,
    inner_radius = NULL,
    outer_radius = NULL,
    window = NULL,
    scale = c("fine", "broad", "custom"),
    normalize = FALSE,
    filename = "",
    overwrite = FALSE,
    ...
) {
  r <- first_layer(x)
  scale <- match.arg(scale)
  w <- bpi_window(r, inner_radius, outer_radius, window, scale)
  focal_mean <- terra::focal(r, w = w, fun = mean, na.rm = TRUE, na.policy = "omit")
  out <- r - focal_mean
  if (isTRUE(normalize)) {
    focal_sd <- terra::focal(r, w = w, fun = stats::sd, na.rm = TRUE, na.policy = "omit")
    out <- terra::ifel(focal_sd > 0, out / focal_sd, NA)
  }
  suffix <- if (!is.null(window)) {
    paste0(window, "x", window)
  } else if (!is.null(outer_radius)) {
    paste0("r", outer_radius)
  } else {
    scale
  }
  names(out) <- paste0("bpi_", clean_layer_name(suffix))
  write_raster_if_requested(out, filename, overwrite)
}

bpi_window <- function(r, inner_radius, outer_radius, window, scale) {
  if (!is.null(window)) {
    window <- as.integer(window)
    if (length(window) != 1 || window < 3 || window %% 2 == 0) {
      bt_abort("`window` must be one odd integer greater than or equal to 3.")
    }
    return(matrix(1, nrow = window, ncol = window))
  }
  if (!is.null(outer_radius)) {
    outer_radius <- as.numeric(outer_radius)
    inner_radius <- if (is.null(inner_radius)) 0 else as.numeric(inner_radius)
    if (length(outer_radius) != 1 || outer_radius <= 0 || !is.finite(outer_radius)) {
      bt_abort("`outer_radius` must be one positive finite value.")
    }
    if (length(inner_radius) != 1 || inner_radius < 0 || !is.finite(inner_radius)) {
      bt_abort("`inner_radius` must be one non-negative finite value.")
    }
    require_projected(r, operation = "BPI annulus radii")
    res_xy <- terra::res(r)
    if (length(res_xy) != 2L || any(!is.finite(res_xy)) || any(res_xy <= 0)) {
      bt_abort("BPI annulus radii require finite positive raster cell dimensions.")
    }
    nx <- max(1, ceiling(outer_radius / res_xy[[1]]))
    ny <- max(1, ceiling(outer_radius / res_xy[[2]]))
    x_offset <- seq(-nx, nx) * res_xy[[1]]
    y_offset <- seq(-ny, ny) * res_xy[[2]]
    d <- sqrt(outer(y_offset^2, x_offset^2, "+"))
    w <- ifelse(d <= outer_radius & d >= inner_radius, 1, NA)
    if (all(is.na(w))) {
      bt_abort("BPI annulus does not include any cells.")
    }
    return(w)
  }
  if (scale == "fine") {
    return(matrix(1, nrow = 3, ncol = 3))
  }
  if (scale == "broad") {
    return(matrix(1, nrow = 11, ncol = 11))
  }
  bt_abort("For `scale = 'custom'`, supply `window` or `outer_radius`.")
}

#' @rdname derive_bpi
#' @param windows Integer vector of odd square window sizes.
#' @export
derive_multiscale_bpi <- function(
    x,
    windows = c(3, 11),
    normalize = FALSE,
    filename = "",
    overwrite = FALSE,
    ...
) {
  layers <- lapply(windows, function(w) derive_bpi(x, window = w, normalize = normalize))
  out <- combine_rasters(layers)
  write_raster_if_requested(out, filename, overwrite)
}

#' @rdname derive_slope
#' @export
derive_curvature <- function(x, filename = "", overwrite = FALSE) {
  # Corner weights are NA, not 0, so a missing diagonal neighbour, which has
  # no weight in the four-neighbour index, does not make the result missing.
  kernel <- matrix(c(NA, 1, NA, 1, -4, 1, NA, 1, NA), nrow = 3, byrow = TRUE)
  out <- terra::focal(first_layer(x), w = kernel, fun = sum, na.policy = "omit")
  names(out) <- "curvature"
  write_raster_if_requested(out, filename, overwrite)
}

#' @rdname derive_slope
#' @export
derive_surface_area_ratio <- function(
    x,
    neighbors = 8,
    filename = "",
    overwrite = FALSE
) {
  slope <- derive_slope(x, units = "radians", neighbors = neighbors)
  cos_slope <- cos(slope)
  cos_slope <- terra::clamp(cos_slope, lower = 1e-6, values = TRUE)
  out <- 1 / cos_slope
  names(out) <- "surface_area_ratio"
  write_raster_if_requested(out, filename, overwrite)
}

#' Build a stack of terrain metrics
#'
#' @description
#' Computes selected metrics and returns them as a named raster stack.
#'
#' @inheritParams derive_terrain
#'
#' @return A `terra::SpatRaster`.
#'
#' @details
#' `"default"` currently expands to bathymetry, slope, aspect, northness,
#' eastness, hillshade, roughness, TRI, fine (3 x 3) BPI, broad (11 x 11) BPI,
#' curvature, and surface-area ratio. All metrics are derived locally from the
#' supplied raster.
#'
#' TPI is not in the default stack because the 3 x 3 BPI, which includes the
#' focal cell, equals 8/9 of `terra`'s eight-neighbour TPI: the two layers are
#' perfectly correlated and would be counted twice in PCA or other multivariate
#' summaries. Request `"tpi"` explicitly when it is needed. Roughness and TRI
#' are also strongly correlated on most surfaces; check
#' [terrain_correlation()] before using both as predictors.
#'
#' `"multiscale_bpi"` is an alias of `"bpi"`; each metric is computed once even
#' if it is requested more than once.
#'
#' @examples
#' bathy <- read_bathy(blueterra_example("bathy"))
#' derive_metric_stack(bathy, metrics = "default")
#'
#' @seealso [derive_terrain()]
#' @export
derive_metric_stack <- function(
    x,
    metrics = "default",
    scales = NULL,
    units = c("degrees", "radians"),
    neighbors = 8,
    positive_depth = NULL,
    filename = "",
    overwrite = FALSE,
    progress = TRUE
) {
  r <- first_layer(x)
  units <- match.arg(units)
  if (!is.null(positive_depth) &&
        (!is.logical(positive_depth) || length(positive_depth) != 1 || is.na(positive_depth))) {
    bt_abort("`positive_depth` must be TRUE, FALSE, or NULL.")
  }
  # Sign-dependent metrics are computed on an elevation-like surface.
  surface <- if (isTRUE(positive_depth)) -r else r
  if (identical(metrics, "default")) {
    metrics <- c(
      "bathy", "slope", "aspect", "northness", "eastness", "hillshade",
      "roughness", "tri", "bpi", "curvature", "surface_area_ratio"
    )
  }
  allowed <- c(
    "bathy", "slope", "aspect", "northness", "eastness", "hillshade",
    "rugosity", "roughness", "tri", "tpi", "bpi", "multiscale_bpi",
    "curvature", "surface_area_ratio"
  )
  bad <- setdiff(metrics, allowed)
  if (length(bad) > 0) {
    bt_abort(paste0("Unknown terrain metric: ", paste(bad, collapse = ", ")))
  }
  metrics[metrics == "multiscale_bpi"] <- "bpi"
  metrics <- unique(metrics)
  layers <- list()
  for (metric in metrics) {
    layer <- switch(
      metric,
      bathy = set_clean_names(r, "bathy"),
      slope = derive_slope(surface, units = units, neighbors = neighbors),
      aspect = derive_aspect(surface, units = units, neighbors = neighbors),
      northness = derive_northness(surface, neighbors = neighbors),
      eastness = derive_eastness(surface, neighbors = neighbors),
      hillshade = derive_hillshade(surface, neighbors = neighbors),
      rugosity = derive_rugosity(surface, neighbors = neighbors),
      roughness = derive_roughness(surface),
      tri = derive_tri(surface),
      tpi = derive_tpi(surface),
      bpi = {
        wins <- if (is.null(scales)) c(3, 11) else scales
        derive_multiscale_bpi(surface, windows = wins)
      },
      curvature = derive_curvature(surface),
      surface_area_ratio = derive_surface_area_ratio(surface, neighbors = neighbors)
    )
    layers[[metric]] <- layer
  }
  out <- combine_rasters(layers)
  names(out) <- clean_layer_name(names(out))
  write_raster_if_requested(out, filename, overwrite)
}
