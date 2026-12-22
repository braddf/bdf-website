/** A straight-line segment of a unit's output, from PN or BOALF. */
export interface Segment {
  bmUnit: string | null;
  timeFrom: string;
  timeTo: string;
  levelFrom: number;
  levelTo: number;
  acceptanceNumber?: number;
}

function levelAt(segments: Segment[], time: number): number | undefined {
  for (const s of segments) {
    const from = Date.parse(s.timeFrom);
    const to = Date.parse(s.timeTo);
    if (time >= from && time < to) {
      return s.levelFrom + ((s.levelTo - s.levelFrom) * (time - from)) / (to - from);
    }
  }
  return undefined;
}

/**
 * Wind curtailment over one half hour, in average MW. This is an estimate, not a
 * published figure.
 *
 * For each wind unit, minute by minute: its own plan (the Physical Notification,
 * PN) minus the level of the bid acceptance in force, where that is positive.
 * Where acceptances overlap, the highest acceptance number (the latest) wins.
 * Offers that raise a unit above its plan never offset another minute or unit.
 */
export function curtailment(
  plans: Segment[],
  acceptances: Segment[],
  windUnits: ReadonlySet<string>,
  periodStart: Date,
) {
  const byUnit = (rows: Segment[]) => {
    const map = new Map<string, Segment[]>();
    for (const row of rows) {
      if (!row.bmUnit || !windUnits.has(row.bmUnit)) continue;
      const list = map.get(row.bmUnit);
      if (list) list.push(row);
      else map.set(row.bmUnit, [row]);
    }
    return map;
  };

  const planned = byUnit(plans);
  if (planned.size === 0) throw new Error('No physical notifications for any wind unit');

  const units: Record<string, number> = {};
  for (const [unit, accepted] of byUnit(acceptances)) {
    accepted.sort((a, b) => b.acceptanceNumber! - a.acceptanceNumber!);
    let sum = 0;
    for (let minute = 0; minute < 30; minute++) {
      // Sample mid-minute: levels change in straight lines between whole minutes.
      const time = periodStart.getTime() + (minute + 0.5) * 60_000;
      const plan = levelAt(planned.get(unit) ?? [], time);
      const level = levelAt(accepted, time);
      if (plan !== undefined && level !== undefined) sum += Math.max(0, plan - level);
    }
    if (sum > 0) units[unit] = sum / 30;
  }

  return { mw: Object.values(units).reduce((a, b) => a + b, 0), units };
}
