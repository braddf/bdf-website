/** The /api/grid response. Measured values are null when their source failed. */
export interface GridData {
  /** Start of the last completed half hour. */
  asOf: string;
  period: { date: string; settlementPeriod: number };
  wind: { mw: number | null; capacityMw: number; curtailedMw: number | null };
  /** PV_Live publishes later than Elexon, so this can be one half hour older. */
  solar: { mw: number | null; capacityMw: number | null };
  carbon: { gPerKwh: number | null };
  sources: { elexon: string; pvLive: string; carbon: string };
  stale: boolean;
}
