## Update

This updates blueterra from 0.1.0, the version on CRAN, to 0.3.0. Version
0.2.0 was not submitted. NEWS.md lists the changes. The main ones are:

- `positive_depth = TRUE` in `derive_terrain()` now takes effect (it was
  previously ignored);
- the default metric stack no longer includes TPI, which duplicated the
  3 x 3 BPI;
- sign conversion no longer takes absolute values, so land above the datum is
  not folded into depth; and
- `%||%` is now imported from rlang, so the package works on R 4.1 to 4.3 as
  declared in `Depends`.

The maintainer email address is unchanged.

## Test environments

- GitHub Actions, R 4.6.2: ubuntu-latest, macos-latest, windows-latest.
- Local Ubuntu 24.04, R 4.3.3, `R CMD check --as-cran`.

## R CMD check results

GitHub Actions (all three platforms): 0 errors | 0 warnings | 0 notes.

Local R 4.3.3: 0 errors. The only warning and notes came from the local
machine: the LaTeX `inconsolata` font was not installed for the PDF manual,
the current time could not be verified, and HTML Tidy was not available.

## Reverse dependencies

There are no reverse dependencies on CRAN.
