#!/usr/bin/env Rscript

# Builds the data behind the website home page (pkgdown/assets/dive/).
# Everything shown there is blueterra output from the installed example rasters.
# Run from the package root: Rscript data-raw/site-dive-data.R

library(blueterra)
library(terra)

out_dir <- file.path("pkgdown", "assets", "dive")
dir.create(out_dir, recursive = TRUE, showWarnings = FALSE)

bathy <- read_bathy(blueterra_example("hitw"))
hoyo <- read_bathy(blueterra_example("hoyo"))
sites <- vect(blueterra_example("sampling_rectangles"))

# 1. Surface: interpolated to about 1 m for display only.
fine <- resample(bathy, disagg(rast(bathy), 4), method = "cubicspline")
lim <- unlist(global(bathy, range, na.rm = TRUE))
fine <- clamp(fine, lim[1], lim[2])

# 2. Metrics on the original 4 m cells. BPI uses an 11-cell window.
slope <- derive_slope(bathy)
bpi <- derive_bpi(bathy, window = 11)
vrm <- derive_rugosity(bathy)
to_byte <- function(r, lo, hi) {
  r <- focal(r, 3, "mean", na.policy = "only", na.rm = TRUE) # fill the edge cells
  v <- values(r, mat = FALSE)
  v[is.na(v)] <- lo
  as.integer(round(255 * pmin(pmax((v - lo) / (hi - lo), 0), 1)))
}
ranges <- list(slope = c(0, 90), bpi = c(-30, 30), rugosity = c(0, 0.08))

# 3. Isobath corridors, rasterized on the display grid.
depths <- c(-50, -80, -120)
corridors <- make_isobath_corridors(bathy, depths = depths, width = 5)
corridor_id <- rep(0L, ncell(fine))
for (i in seq_along(depths)) {
  hit <- rasterize(corridors[i, ], rast(fine), field = 1, background = 0)
  corridor_id[values(hit, mat = FALSE) == 1] <- i
}

# 4. Transects down the wall.
rect <- sites[sites$site_id == "hitw", ]
transects <- make_transects(rect, spacing = 60, angle = 90)
samples <- sample_transects(transects, bathy, n = 76)

# 5. One-row summaries for both sites.
fun <- c("mean", "max")
summarize_site <- function(r, id) {
  metrics <- derive_terrain(r, metrics = c("slope", "rugosity"))
  s <- as.data.frame(summarize_terrain(metrics, sites[sites$site_id == id, ], fun = fun))
  d <- unlist(global(r, range, na.rm = TRUE))
  list(
    site = s$site_name,
    shallowest = round(-max(d)), deepest = round(-min(d)),
    slope_mean = round(s$slope_deg_mean, 1), slope_max = round(s$slope_deg_max, 1),
    rugosity_mean = signif(s$rugosity_vrm_3x3_mean, 2)
  )
}

meta <- list(
  size_m = c(xmax(bathy) - xmin(bathy), ymax(bathy) - ymin(bathy)),
  fine = c(ncol(fine), nrow(fine)),
  coarse = c(ncol(bathy), nrow(bathy)),
  z = list(min = unname(lim[1]), max = unname(lim[2])),
  ranges = ranges,
  isobaths = -depths,
  cells_over_60 = round(100 * mean(values(slope, mat = FALSE) > 60, na.rm = TRUE), 1),
  transects = lapply(split(samples, samples$transect_id), function(d) {
    d <- d[!is.na(d[[names(bathy)]]), ]
    if (d$y[1] < d$y[nrow(d)]) { # start at the shelf
      d <- d[rev(seq_len(nrow(d))), ]
      d$distance <- max(d$distance) - d$distance
    }
    list(
      x = round(d$x - xmin(bathy), 1),
      y = round(ymax(bathy) - d$y, 1),
      d = round(d$distance, 1),
      z = round(d[[names(bathy)]], 1)
    )
  }),
  sites = list(summarize_site(bathy, "hitw"), summarize_site(hoyo, "hoyo"))
)
names(meta$transects) <- NULL
jsonlite::write_json(meta, file.path(out_dir, "wall.json"), auto_unbox = TRUE, digits = 4)

z16 <- round(65535 * (values(fine, mat = FALSE) - lim[1]) / diff(lim))
con <- gzfile(file.path(out_dir, "wall.bin.gz"), "wb", compression = 9)
writeBin(as.integer(z16), con, size = 2, endian = "little")
writeBin(as.raw(to_byte(slope, 0, 90)), con)
writeBin(as.raw(to_byte(bpi, ranges$bpi[1], ranges$bpi[2])), con)
writeBin(as.raw(to_byte(vrm, 0, ranges$rugosity[2])), con)
writeBin(as.raw(corridor_id), con)
close(con)

str(meta[setdiff(names(meta), "transects")])
cat("transects:", length(meta$transects), "\n")
