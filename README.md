# raah راہ

The path, made simple

## Run the pilot

Use Node 24 with built-in SQLite. There are no third-party runtime packages to install. In the extracted project directory run:

```sh
node scripts/build.mjs
node --test scripts/*.test.mjs
node scripts/preview.mjs
```

Open the printed loopback address. PORT selects a different port. The preview creates .sites-runtime/preview.sqlite, runs local migrations and supplies one demo identity. Keep it on loopback. Career-Atlas.html is the self-contained browser edition. Its data stays on that device and employer feeds may restrict cross-origin requests.

## Architecture and deployment

src/index.html, style.css and globe.js supply the interface. app.js renders hash-routed views with native DOM events. matching.js extracts advert evidence, directions and contacts. feeds.js searches nine selected public employer boards and supports individual ATS links. register.js retrieves the UK government sponsor register. The frontend sends search terms and location to the Worker and evaluates the applicant’s skill terms locally. No central LLM is used. CV drafts use profile text and optional on-device rewriting where supported.

The compiled ES module Worker is dist/server/index.js. The build copies .openai/hosting.json and the ordered drizzle migrations into dist. Deploy with the existing Sites project, its DB binding, synchronized source and matching build archive. The host applies migrations before switching the Worker. Existing application rows have an empty listing URL until a source is known. Rebuild and test before publishing. Preserve the prior Sites version for rollback. Do not deploy the demo identity adapter to a public host. Never trust a user-supplied identity header outside the Sites gateway.

Applications use a compound owner/job key, parameter-bound SQL and optimistic concurrency. Profiles, preferences, bookmarks and drafts currently use account-scoped local browser storage. Same-browser access on shared devices and cross-device profile portability need review before public launch. Store future provider credentials only in server-managed secrets. Exclude databases, CVs, emails, tokens and environment files from archives and Git.

## Discovery and dashboard

In Profile or Find roles choose a UK licensed employer, an explicit sponsorship offer in the advert, or general discovery. The licence establishes UK employer registration only. Explicit mode uses positive vacancy language and excludes uncertain cases. General mode permits worldwide employers. Every suggested job needs a published recruitment contact. Each search considers at most 30 matching candidates after board retrieval. Feed outages and missing contacts can produce empty searches. The pilot does not crawl the whole web.

In general mode enter comma-separated skills. Coverage is the percentage of these skills found as terms in the vacancy. Default 85%, adjustable. A blank list browses without scoring. The value measures text overlap and has not been validated against hiring outcomes. Open the employer listing, submit externally and confirm in raah. The account dashboard stores submission date, role, employer, location, contact, response status, follow-up and listing URL. The next action is derived from status and due date. The first chase is seven calendar days later. Recording a reply stops the chase. Existing unknown dates or links stay blank.

## Public account architecture — planned

Use a managed OpenID Connect provider with verified email or passkeys and server-managed secure sessions. Map provider and stable subject to an internal user ID. Authenticate every API call at the gateway. Keep application and profile records keyed by this ID and add two-account tests before migration. Migrate local CV/preferences only with the signed-in user's consent. Maintain an account deletion endpoint requiring recent authentication; delete applications, preferences, sync cursors and tokens, revoke provider consent and document backup retention.

Optional Gmail sync requires separate read consent from each applicant, encrypted refresh tokens, disconnect/revoke controls, and OAuth verification as applicable. Use a queue with a per-account history cursor and idempotent message-ID processing. Match replies to a known application and request confirmation when ambiguous. Keep only necessary metadata and allow manual overrides. Independent sign-in, Gmail sync, account deletion and automated outreach are not implemented. No personal mailbox connection is used.

## Economics and launch gates

Free pilot discovery, contact evidence and application tracking have no payment gate. All payment routes reject requests. Legacy billing prototypes are excluded from the deployable Worker. £10, £15 and £20/month plus a possible seven-day trial are research hypotheses. Optional CV editing or interview preparation could be tested separately. UK guidance restricts work-finding fees for employment agencies and bundling work-finding with paid services. Determine applicability and launch jurisdictions with counsel before offering paid products.

Planning example: 100 monthly users making 20 searches each generate 2,000 search requests plus assets and tracker calls. At 10 saved applications each, there are 1,000 new rows plus updates. Measure Worker CPU time, register parsing, provider latency, D1 reads and writes, and storage before forecasting. Direct Cloudflare pricing is a benchmark, not a quote for Sites. No metered AI calls occur today. For a future optional hosted model, 100 users × 10 drafts × 3,000 input and 800 output tokens implies 3M input and 0.8M output tokens per month. Multiply each volume by the selected model’s per-million price. Hosting plan, OAuth verification, email, monitoring and support are additional costs.

[Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) · [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) · [UK agency rules](https://www.gov.uk/employment-agencies-and-businesses) · [Optional services](https://www.gov.uk/employment-agencies-and-businesses/providing-nonwork-finding-services)

## QA and outstanding work

Local browser checks exercised Workspace, Profile, Saved and Applications at 320, 390, 768 and 1280 CSS pixels. All 16 navigation/layout checks completed without document overflow. The tracker has its own horizontal scroll region. Real iOS/Android keyboards, screen readers, large text and a cohort of long translated job titles still need device testing. Use the footer checkbox to compare the current monochrome and prior lavender palettes. The public launch also requires feed coverage and licensing review, user research, sponsorship classification audits, privacy/deletion testing and identity migration. Fixture tests verify system behaviour; they do not establish the number of currently open jobs.
