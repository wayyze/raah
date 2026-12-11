# Career Atlas

A first pilot for applicants across fields and countries. Open **Career-Atlas.html** in a desktop browser for the standalone version. Profiles, application notes, and drafts for saved roles stay in that browser. Searches in the standalone file contact employer feeds directly and depend on network access and the feed's cross-origin settings.

For a server-backed preview, use Node.js 22 or newer from this folder:

```sh
node scripts/build.mjs
node --test scripts/*.test.mjs
node scripts/preview.mjs
```

Open the loopback address printed by the preview. The server fetches public posting data on demand. Matching uses transparent word and phrase rules. An optional browser-provided language model can refine CV text on compatible devices. This pilot has no background scheduler or automatic email sender.

The build recreates the standalone HTML and the deployable Worker. Project sources are in `src/`. Provider adapters and board coverage are in `src/feeds.js`. Fit checks and career directions are in `src/matching.js`.


### UK sponsor checks
Before returning search recommendations, Atlas reads the latest CSV attachment from the official GOV.UK Content API for the Worker and Temporary Worker register. It verifies the employer name or an unambiguous trading name recorded in the CSV. The employer card includes the registered entity, route, rating, date and source link. All discovery locations currently use this UK employer filter. A UK licence does not confirm support for a particular vacancy or authorisation in another country. Manual vacancy checks can also show why an employer could not be verified. The standalone browser build requires cross-origin access to both the publication and the CSV.

### Membership and checkout
The hosted Worker uses the Sites authenticated user ID and the D1 binding DB. Apply the schema under drizzle before serving. A signed-in applicant explicitly starts a card-free 168-hour trial. Once that trial ends, the applicant can choose a £10 monthly subscription. Clearing browser storage does not reset the trial. Stripe-hosted Checkout and the customer portal need the server-only runtime variables STRIPE_SECRET_KEY and STRIPE_PRICE_ID. Configure one active GBP 1000-pence monthly recurring licensed price and enable subscription cancellation in the Stripe customer portal. Confirm the merchant account country, taxes and test-mode checkout before accepting payments. Membership is checked against Stripe on access after the free week. The downloadable founder preview is separate from hosted billing. The local server uses a loopback-only demo identity and SQLite.

### Applications
Open an employer listing from Find roles, then select **I’ve applied** on the Applications dashboard. The hosted tracker belongs to the signed-in account and works without mailbox access. The downloadable version stores its tracker in the current browser. Search checks up to 30 sponsor-matched adverts per query for a published recruitment email or recruiter LinkedIn profile. Confirmed applications carry over the contact and suggest a follow-up seven calendar days after submission. Edit the dates, contact or response status in the table. Replied, Interview, Offer, Rejected, Withdrawn and Closed stop the follow-up. Older applied bookmarks can be assigned their original submission date.
