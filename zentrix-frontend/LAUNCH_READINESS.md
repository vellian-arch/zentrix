# ZENTRIX frontend launch readiness

Updated 15 December 2026.

## Website theme and build fixes (16 December 2026)

- Replaced the mixed green/navy/near-black interface accents with a consistent violet, lavender, white, and slate palette across existing feature screens using shared theme rules.
- Updated the landing page primary action and feature panels so they no longer use black or dark-green fills.
- Self-hosted the installed Geist font files through `next/font/local`; production builds no longer need to download fonts from Google.
- Set Turbopack's root to the frontend project directory to avoid confusing the parent `package-lock.json` with the app root.
- Verification: `npm run build` passes and generates all 55 application routes. `npm run lint` reports 0 errors and 6 existing warnings in the freelancer portfolio (one effect dependency and five `<img>` optimization warnings).

## Work completed

- Reviewed the existing Next.js frontend and the supplied NestJS backend without rebuilding existing workflows.
- Confirmed backend route paths for identity, public jobs, company and individual-client hiring, applications, payment agreements, delivery, and storage.
- Preserved the 40% platform commission, 60% freelancer share, 40% upfront / 60% completion schedule, agreement confirmation, and separate company and individual-client flows.
- Added a private backend URL resolver (`BACKEND_URL`, falling back to the existing `NEXT_PUBLIC_API_URL`).
- Routed public job discovery through a same-origin Next.js API handler and pointed local configuration to the backend at `http://localhost:3000`.
- Added public job detail pages using the backend's existing `GET /public/jobs/:jobId` endpoint.
- Reworked the public homepage into a clearer enterprise marketplace layout, removing fabricated opportunity previews and explaining the actual discover, agree, and deliver flow.
- Updated the shared interface palette to soft neutral surfaces, deep teal, and a restrained mint accent; added global focus and selection states, improved marketing metadata, and fixed text encoding artifacts.
- Added landing pages for companies, community/hackathons, repositories, about, privacy, and terms so existing marketing links resolve. Privacy and terms are visibly identified as drafts requiring legal review.
- Changed individual-client project publishing to use Next.js client navigation instead of a full-page reload.
- Fixed public jobs retry, connected category search links to initial URL filters, and carried the selected job through sign-in into the freelancer application dialog.
- Updated the public job action to clearly open opportunity details and corrected the freelancer empty-project CTA to open the signed-in work browser.
- Reworked the freelancer dashboard into a clean marketplace workspace with compact top navigation, left workspace menu, account summary, profile completion actions, and task cards; replaced the previous arrow mojibake with readable action labels.
- Shifted the interface accent toward a familiar freelance-marketplace green and neutral white/gray surfaces.
- Standardized signed-in workspace navigation across freelancer, company, and individual-client pages with one shared header and matching role links.
- Unified workspace backgrounds, primary button, and status accent colors so dashboard sections no longer switch between blue, navy, and green themes.

## Verification

- Frontend `npm run build`: passed after navigation interaction fixes, with all 47 page/API routes. Dynamic job details render on demand.
- Frontend `npm run lint`: passed with 6 warnings (portfolio effect dependency and unoptimized `<img>` elements); zero errors.
- Backend `npm run test -- --reporter=dot`: passed, 52 files / 377 tests.
- Backend `npm run test:e2e -- --reporter=dot`: passed, 1 file / 1 test. Vitest logged a missing legacy JavaScript source map and PostgreSQL SSL compatibility advisory; these did not fail the test.
- Backend source confirms `GET /public/jobs` and `GET /public/jobs/:jobId`; exact frontend contract uses the backend's `{ job }` detail response and `{ data, pagination }` list response.
- No live payment, email, or production change was performed.
- Local HTTP smoke check could not complete: port 3001 was already in use, and requests to its existing listener timed out. The listener was left untouched.

## Payment automation update

- Added authenticated frontend proxies for initializing the upfront and completion checkouts and capturing an approved PayPal order.
- Added checkout controls to individual-client accepted-project details, with Stripe and PayPal options and the existing 40% / 60% installment schedule. Provider-confirmed webhooks remain the source of truth for successful payments.
- Updated backend payment authorization to allow the individual client that owns an agreement, while keeping company organization-owner/admin checks. PayPal's return URL now carries the payment transaction reference needed for capture.
- Frontend and backend production builds pass. Backend unit tests pass (54 files / 387 tests), including automatic payout adapters; frontend lint passes with 6 portfolio warnings and backend lint passes with existing warnings.
- **Live payments are not enabled:** configured Stripe credentials are test-mode and PayPal is sandbox. The backend is also missing `FRONTEND_URL`, and `PAYPAL_WEBHOOK_ID` is empty. These settings were checked without printing credential values.
- Added backend automatic payout dispatch after confirmed completion payments and fee reconciliation. Stripe transfers use the original charge and a connected Stripe account; PayPal payouts use idempotent payout batches and verified payout-status webhooks. Payout records are stored and failed PayPal payouts return installments to held status.
- Added freelancer payout settings with Stripe Connect onboarding and PayPal payouts to the freelancer's verified ZENTRIX email. Automatic payouts preserve the 40% platform commission and 60% freelancer gross share, deduct reconciled incoming processing fees, and wait for completed delivery, successful full payment, no active dispute/refund, and an enabled destination.
- **Automatic transfers are opt-in:** `PAYMENT_AUTOMATIC_PAYOUTS_ENABLED` is currently missing, so the service does not send payouts. An automatic approval review rejected changing this to enabled by default or dispatching payments merely when an account becomes enabled, citing the risk of irreversible transfers without explicit live-mode approval. No real charge or payout was initiated.
- Company payment checkout still needs to be surfaced in a company project-management workflow; the current frontend payment controls are in individual-client application details.

## Attention required before launch

- Configure `BACKEND_URL` for each environment; local default assumes the backend listens on port 3000 and frontend on another port.
- Recheck the local HTTP smoke flow when the existing port 3001 listener is available or a dedicated port is authorized/free.
- The backend checkout includes identity registration/login, but user-facing review and email verification against configured SMTP remain necessary.
- Replace the privacy and terms drafts with counsel-reviewed notices tailored to the operating entity and launch jurisdictions.
- The companies, hackathons, and repositories pages currently provide marketing and account-entry information; full company discovery, event listings, and public repository features need product/backend data integration if they are in launch scope.
- Verify account role journeys and payment/installment, delivery, disputes/refunds, payout, and storage with a reachable test database and provider test credentials. No real payment was initiated.
- Complete a browser/manual smoke pass for account creation, email verification, each role dashboard, public job discovery/details, applications, agreement confirmation, delivery, and checkout/payout test-mode actions. Local HTTP requests to the existing listener on port 3001 timed out; it was not modified or stopped.
- Verify production secrets, domain/CORS settings, email delivery, payment webhooks, storage, monitoring, backups, support procedures, privacy, and terms before launch.
- With explicit approval, configure live Stripe and PayPal credentials, set `PAYMENT_AUTOMATIC_PAYOUTS_ENABLED=true`, set `FRONTEND_URL`, configure the PayPal webhook ID and subscribe to payout item/batch events, then run supervised provider sandbox checks before live activation. The current Stripe keys are test-mode and PayPal is sandbox.
- Add a company project checkout workflow and verify both company and individual-client checkout, webhook, completion, and payout flows. Existing completed agreements that had no payout destination at completion also need a controlled retry path.
- Add company checkout controls to its project workflow and verify both company and individual-client journeys through provider checkout and webhook confirmation.

## Launch status

Not launch-ready yet. Payout execution code is implemented but gated off; live payment credentials, callback/webhook configuration, company checkout UI, payout retry handling for missing destinations, browser workflows, and production integrations remain incomplete or unverified. Legal drafts need review, and advertised community features are informational pages pending product/backend integration.
