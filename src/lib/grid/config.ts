/**
 * Registered generation capacity of the grid-connected (T_) wind BM units, from
 * https://data.elexon.co.uk/bmrs/api/v1/reference/bmunits/all on 2026-12-22.
 * (T_WLNYO-4 is listed twice there and counted once here.)
 * It covers the same units as the output figure (FUELINST), so it leaves out
 * the smaller wind farms connected to local networks.
 * The unit ids are in wind-units.json: refresh with scripts/update-wind-units.mjs.
 */
export const WIND_CAPACITY_MW = 30_267;

export const HALF_HOUR_MS = 30 * 60 * 1000;

const ELEXON = 'https://data.elexon.co.uk/bmrs/api/v1';

export const ENDPOINTS = {
  fuelinst: `${ELEXON}/datasets/FUELINST`,
  physical: `${ELEXON}/balancing/physical/all`,
  acceptances: `${ELEXON}/balancing/acceptances/all`,
  pvLive: 'https://api.pvlive.uk/pvlive/api/v4/gsp/0?extra_fields=capacity_mwp',
  carbon: 'https://api.carbonintensity.org.uk/intensity',
};

export const SOURCES = {
  elexon: 'Elexon BMRS',
  pvLive: 'Sheffield Solar PV_Live',
  carbon: 'NESO Carbon Intensity API',
};
