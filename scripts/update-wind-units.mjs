// Refreshes the list of grid-connected wind units from Elexon's BM unit reference
// (2 MB, so it is not fetched at runtime). Run: node scripts/update-wind-units.mjs
import { writeFileSync } from 'node:fs';

const url = 'https://data.elexon.co.uk/bmrs/api/v1/reference/bmunits/all';
const res = await fetch(url);
if (!res.ok) throw new Error(`${url}: ${res.status}`);

const units = new Map();
for (const u of await res.json()) {
  if (u.fuelType === 'WIND' && u.elexonBmUnit?.startsWith('T_')) {
    units.set(u.elexonBmUnit, Number(u.generationCapacity) || 0);
  }
}

const ids = [...units.keys()].sort();
writeFileSync(
  new URL('../src/lib/grid/wind-units.json', import.meta.url),
  `${JSON.stringify(ids, null, 0)}\n`,
);
const total = [...units.values()].reduce((a, b) => a + b, 0);
console.log(`${ids.length} units, ${total.toFixed(0)} MW registered. Update config.ts if this moved.`);
