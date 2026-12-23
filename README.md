# bradfulford.co.uk

My personal site. Astro, static pages, one on-demand endpoint.

## Run it

Needs Node 24 (see `.tool-versions`) and pnpm.

```sh
pnpm install
pnpm dev      # local server, including /api/grid
pnpm test
pnpm build    # type check, then build
```

## Update the CV

Export the Doc as Markdown, replace `src/content/cv.md` and rebuild. The parser
fails the build on anything it does not recognise.

## Social preview image

`public/og.png` is drawn by `node scripts/og-image.mjs`, which needs Chrome
(set `CHROME` if it is not in the usual macOS place). It carries no live figures.

## Deploys

Vercel, connected to this repository. Pushing `main` deploys production; other
branches get preview URLs.

## Switching the domain over

DNS for bradfulford.co.uk is already on Vercel, and both the old `website`
project and this one (`bdf-website`) are in the `modest` team. The switch moves
the domain between projects: no nameserver or record changes, so no TTL to lower
and Google email is untouched.

Before:

- [ ] `public/brad-fulford-cv.pdf` is committed and downloads from the preview.
- [ ] `main` is deployed and looks right on bdf-website-beta.vercel.app.
- [ ] Do not delete the old project or its deployments. It is the rollback, and
      it uses Node 12, so expect that it cannot be rebuilt.

Switch:

- [ ] In `website` → Settings → Domains, remove `bradfulford.co.uk` and `www`.
- [ ] In `bdf-website` → Settings → Domains, add both, with `www` redirecting to
      the bare domain.

After:

- [ ] Both addresses load over HTTPS, and `www` redirects.
- [ ] `/`, `/cv`, `/contact`, `/api/grid` and the PDF all load.
- [ ] Send a test email to the hello@ address.

To roll back, move both domains back to `website`.

## Analytics

[Fathom](https://usefathom.com/), which sets no cookies. Put the site ID in
`fathomId` in `src/lib/site.ts`. It loads on production builds only.

## Grid data

The home page draws the GB grid from `/api/grid`.

| Figure | Source |
|---|---|
| Wind output | Elexon BMRS, `FUELINST`: mean of the five-minute readings |
| Curtailment | Elexon BMRS, physical notifications (PN) and bid-offer acceptances (BOALF) |
| Solar output and capacity | [Sheffield Solar PV_Live](https://www.solar.sheffield.ac.uk/pvlive/) |
| Carbon intensity | [NESO Carbon Intensity API](https://carbonintensity.org.uk/) |

The same three also supply the last 24 hours: wind and solar by the half hour,
and carbon intensity.

None needs a key. Contains BMRS data © Elexon Limited copyright and database right 2026.

Figures are for the last completed half hour. PV_Live publishes later, so solar
can be one half hour behind. Wind means grid-connected wind farms only: smaller
ones on local networks are in neither the output nor the capacity
(30,267 MW, registered capacity of those BM units, 2026-12-22).

### Curtailment is an estimate

For each wind unit, minute by minute: the unit's own plan (PN) minus the level
of the latest bid acceptance, where positive, averaged over the half hour. It
lives in `src/lib/grid/curtailment.ts`, and each run logs the per-unit figures.

Limits:

- It trusts the PN. A unit that over-declares looks more curtailed than it was.
- It counts every accepted bid, whatever the reason for it.
- It misses embedded wind and any turndown arranged outside the Balancing Mechanism.
- The unit list is a snapshot. Refresh it with `node scripts/update-wind-units.mjs`.

Idle turbines on the drawing are curtailed ÷ (output + curtailed), in tenths, and
the label gives the same tenth as a percentage.

### Caching

There is no scheduled job. Vercel's CDN caches the response, so the function
runs only while people are visiting.

| Result | CDN |
|---|---|
| All sources answer | fresh until 5 minutes after the next half hour |
| Some fail (`null` fields, `stale: true`) | fresh for 5 minutes at most |
| All fail | 503, not cached |

While its tab is visible the page checks every 5 minutes, and only asks for new
figures when a later half hour should be out.

A stale copy can be served for a day while revalidating or if the function
errors. Browsers keep a response for 5 minutes.
