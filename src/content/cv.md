# Brad Fulford — CV

Dec 17, 2026 · @Brad

## Senior Full-Stack Engineer

Bristol, UK · hello@bradfulford.co.uk · [bradfulford.co.uk](https://bradfulford.co.uk) · [github.com/braddf](https://github.com/braddf)

Product-focused full-stack engineer with 10+ years building production software, from e-commerce and CRMs to consumer apps and, for the last four years, the forecasting platform energy traders and grid operators use at Open Climate Fix, where I also led the product side. Using LLM coding tools since 2022, from autocomplete to agents, and drew on that to design and lead OCF’s org-wide adoption.

## Experience

### Open Climate Fix • Senior Full-Stack Engineer + Head of User Product

Sep 2022 – Feb 2027 · Head of User Product from late 2023 · ML solar and wind forecasting for traders and grid operators

- **Redesigned OCF’s forecast API into a versioned, multi-country product** (Python, FastAPI): country-first routes, rate limits and OAuth-enabled docs; released May 2026 (NL, then GB), Germany ready for early 2027. Rebuilt the busiest endpoint as a pre-warmed cache over the new data platform (gRPC, Rust JSON serialiser), and cut multi-site responses from 63.7s to 5.9s with capped concurrent calls.
- **Contributed to OCF’s data platform overhaul** (Go), defining the internal data interfaces our services needed. Moved forecast pipelines to data-availability triggers in Airflow, with late-input alerting.
- **Ran and iteratively improved production on AWS**: services on ECS via Elastic Beanstalk, forecast runs as Fargate tasks orchestrated by Airflow, RDS Postgres, Lambda, S3, IAM and CloudWatch. Traced a runaway bill to NAT gateway traffic (\~$1.2k/day) and instigated budget alarms.
- **Owned identity, access and platform security**: subscription-driven Auth0 roles (trials, per-country access, intraday limits), HubSpot-synced company access, API hardening and a security audit.
- **Built OCF’s status platform** (Node/TypeScript, Postgres) on separate infrastructure, so outages can still be communicated if the platform is down: upstream data checks, a public API and in-app banners.
- **Re-architected the five-year-old React/Next.js app** behind a new characterisation test suite: OpenAPI-typed client, countries as configuration. Against the old app: \~14× less JavaScript, chart data \~4× faster, time steps \~6× faster (\~20× with cloud imagery), and contrast failures down from 17% to 1%. Relaunched in Oct 2026 as one multi-country app, with a new design system and rebrand.
- **Set technical direction, often unprompted**: 31 recorded technical decisions from Sep 2025 to Dec 2026, 14 of them started myself, from the v1 API and the company access model to the security audit and AWS budget alarms. The team routes software design calls, client technical answers and larger PRs to me.
- **Lead reviewer for backend and infrastructure**: in 2026 I reviewed 166 teammates’ PRs across 12 repos and gave the final approval on 88 of the 102 backend and infrastructure PRs that merged. Patterns from those reviews (auth before cache, guards on new routes, tests before merge) became team practice, and they caught issues like a leaked API token before release. Set up the incident log and templates, importing 41 past incidents so fixes are searchable, and designed the async on-call rota and the quarterly roadmap template every team now uses.
- **Product owner** across regional, site and multi-country products for 20–30 paying clients: roadmap, documentation, UI and API releases (\~39, with UAT and release notes), incidents and client comms. Built UKPN’s client UI in about two weeks from an agreed spec.
- **Ran user research and led pricing and packaging**: interviewed clients over \~3 years, collated feedback and fed it into feature planning; trial flows, per-country tiers, intraday limits and a premium cloudcasting tier, mostly shipped as I proposed them.
- **Line-managed and mentored a developer** from Mar 2026, growing them from 34 PRs in H1, mostly frontend, to 119 across 12 repos in H2, 40 of them in the API, including new services. Interviewer on 3+ hiring rounds.

---

### Future Joinery Systems • Lead Developer (part-time)

Sep 2020 – Dec 2025 · Alongside OCF from 2022 · Configurator software that sends furniture models to CNC mills

Node/GraphQL backend, three Next.js frontends and a SketchUp plugin. Moved the GraphQL API from REST-style usage to a schema-native design; managed \~3 developers.

### Modest Digital Ltd • Contract Developer

Sep 2021 – Sep 2022 · Own limited company

Shopify builds and integrations, and an MVP for a healthcare startup. Freelance web development before that, from 2009.

### Cookpad (Moment project) • Contract Software Developer

Sep 2020 – Sep 2021 · Mobile web platform built on ML-processed (auto-labelled and cut) cooking timelapses

Built the cooking diary, and a paid course tier where a chef reviews each of three cooks and records voiceover tips before the next (Ruby on Rails, StimulusJS).

### Wriggle • Developer

Feb – Aug 2020

Food and drink discovery app with 10k+ users (AngularJS, Cordova, MongoDB), plus pandemic pivots such as the Bristol Pantry Shopify store.

### Cordero CRM (Cripps Barn Group) • Software Developer

Jan 2017 – Feb 2020

Built a multi-tenant CRM for the events and hospitality group (Laravel, MySQL, React, AWS).

## AI engineering and adoption

- **Led OCF’s Claude rollout**: team plan, budget, data-handling norms and onboarding; 12 active seats.
- **Built a shared plugin library** (5 plugins, 10 skills) for planning, onboarding, PR and review drafting, branded data viz and API usage analytics. Rolled out org-wide; all now in regular use.
- **Built a replay harness for forecast post-processing**: four proposed adjuster changes improve on the raw blend by up to 9.8% in simulation, against \~5.8% today.
- **Rebuilt the 2026 UI with AI coding agents**, working in planned phases with parallel agents and reviewing every change myself. Then an AI-assisted review: 58 findings, \~1,200 dead lines cut.

---

## Selected projects

- **Groentetas Utrecht** (Next.js, TypeScript, Postgres, Stripe; voluntary, live since 2022): built and run the whole platform for a student-run weekly veg bag **non-profit**: 7,000+ orders to date, 50–100 a week in term time. Handles accounts, orders, payments, collection at three locations and admin. A new student board takes over each year, so admin has to work without training.
- **Household tariff optimiser** (TypeScript): finds the best Octopus tariff for any household from its consumption data and smart devices, across multiple accounts (incl. business) and API keys.
- **Campsite booking and payments system** (Next.js, TypeScript, Airtable, Postgres, Stripe): a custom system for a working campsite, run by non-technical staff without support and still in production years later.
- **Mortgage overpayment calculator** (Python; open source, Dec 2026): models what overpayments do over the life of a mortgage, to show whether, when and how much overpaying helps in the long run.

## Skills

- **Backend and data:** Python (FastAPI, SQLAlchemy, pytest), Node/TypeScript services, PostgreSQL, Prisma, Knex/Objection, Zod, GraphQL, REST and API design, gRPC, Airflow, caching, Go (basic); testing with Jest, Cypress and characterisation tests
- **Cloud, ops and identity:** AWS (ECS/Elastic Beanstalk, Fargate, RDS, Lambda, S3, IAM, CloudWatch), Docker, GitHub Actions, Terraform (light), Sentry, Render, Vercel; Auth0 (OAuth/PKCE, roles, custom claims), magic-link and session auth, Stripe, Shopify, HubSpot, transactional email (Resend, MailerSend)
- **Frontend:** TypeScript, React, Next.js (SSR, SSG, ISR, Server Components), SvelteKit, Vite, Tailwind, Sanity CMS, design systems and tokens, Mapbox GL, Leaflet, data viz; performance (bundle size, Core Web Vitals) and accessibility (WCAG)
- **AI:** Claude Code, plugin and skill authoring, MCP connectors, multi-agent workflows
- **Domains:** Energy (GB grid, Elexon, NESO, solar and wind forecasting, curtailment, tariffs); e-commerce and payments; CAD-to-CNC manufacturing; consumer and B2B apps

## Education

- **2012–2015:** BSc Architecture, Cardiff University, then Part I Architectural Assistant
- **2010–2012:** A Levels in Biology, Chemistry, Physics and Maths, King’s Ely
