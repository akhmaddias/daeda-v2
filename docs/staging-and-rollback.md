# Staging and rollback

The isolated staging project is `daeda-v2-staging` on Spark. Its default Firestore database is in `us-central1`. Use the `Daeda v2 Staging` Firebase web app for staging configuration. Keep the legacy site's project `canteen-581c0` and public domains outside staging operations. [Staging project](https://console.firebase.google.com/project/daeda-v2-staging/overview)

## Rehearse the migration

Use Application Default Credentials for a staging operator who can read and write Firestore. Save the exported snapshot outside the repository. The cloud importer targets only `daeda-v2-staging`. It creates documents atomically in an empty catalog, verifies an identical retry, and stops if the destination differs. Compare a new snapshot before planning a refresh of a catalog that staff have already edited.

```sh
DAEDA_REHEARSAL_DIR=$(mktemp -d)
DAEDA_SNAPSHOT="$DAEDA_REHEARSAL_DIR/legacy.json"
npm run migrate:legacy -- export "$DAEDA_SNAPSHOT"
npm run migrate:legacy -- inspect "$DAEDA_SNAPSHOT"
npm run migrate:legacy -- check-images "$DAEDA_SNAPSHOT"
npm run migrate:staging -- import "$DAEDA_SNAPSHOT"
npm run migrate:staging -- verify "$DAEDA_SNAPSHOT"
```

The December 19, 2026 export matched 401 Firestore dishes, including 64 active dishes, 520 add-on links, and the saved delivery-time value. All 161 distinct image URLs served image content. A second cloud import verified the same records without writing again.

The Firebase Security Rules test API passed ten cases with guest, customer, staff, admin, and tester claims. The tested rules were then published to staging Firestore. Live anonymous requests read an active dish and the delivery setting and were denied access to an inactive dish and an order document. The role cases used synthetic claims. Real Firebase Auth sign-ins and deployed Functions and Storage checks belong to the hosted rehearsal.

## Release checks

| Check | Expected result |
| --- | --- |
| Public menu and contacts | The daily and weekly menus, delivery page, and old direct and hash links open the intended views. Active dishes and delivery information can be read. Inactive dishes and orders are private. |
| Business dates | At the Saturday-to-Sunday midnight boundary in `Asia/Almaty`, the today and tomorrow options advance on `menu.daeda.kz`. Other hosts offer tomorrow only. |
| Staff and admin | Staff can read the full catalog and update permitted scheduling fields through the callable. Admins can also update prices, images, and the saved delivery time. Ordinary accounts and checkout testers lack staff permissions. |
| Checkout authorization | Public callers and accounts without `checkoutTester: true` cannot submit checkout. The checkout callable is enabled only for the named staging project or the demo emulator. Firestore client reads and writes to orders are denied. |
| Order persistence | Submit the same test checkout concurrently with the same request ID. Both responses return the same receipt and one Firestore order exists. Check catalog pricing, add-on quantities, kitchen assignments, and rejection when that ID is reused with different input. |
| Email handoff | Once ps.kz is ready, verify with a staging order that the intended staff receive the message. Obtain sign-off before enabling public v2 checkout. |

Run `npm run test:emulators` for local permission, availability, Storage upload, and checkout checks. Use synthetic accounts and contact details for cloud rehearsals. Keep the same request ID for a retry and record the resulting Firestore receipt ID as evidence.

## Hosted staging after Blaze is authorized

App Hosting, Cloud Functions deployment, and Cloud Storage provisioning require Blaze. Spark can host the staging Firestore and web app configuration. It cannot run the hosted Next.js storefront and checkout stack. Keep public traffic on the legacy site during this work. [App Hosting setup](https://firebase.google.com/docs/app-hosting/get-started) · [Cloud Storage requirements](https://firebase.google.com/docs/storage/web/start)

1. Enable Email/Password sign-in for staging and create synthetic accounts. Assign `role: "staff"` or `role: "admin"` only to the corresponding test accounts. Give the checkout tester the separate `checkoutTester: true` claim.
2. Provision Cloud Storage and deploy Functions and Storage rules with the explicit target `--project daeda-v2-staging`. Set `DAEDA_CHECKOUT_STAGING_PROJECT_ID=daeda-v2-staging` in `functions/.env.daeda-v2-staging` for the test callable. If the bucket differs from the default, set `DAEDA_FIREBASE_STORAGE_BUCKET` to the same value in Functions and the storefront. Verify the project ID and credentials before deployment.
3. Create the App Hosting backend using the staging web app. Use a private staging branch in a separate GitHub repository, or deploy local source directly to App Hosting. Set the staging project's web app values as `DAEDA_FIREBASE_PROJECT_ID` and `DAEDA_FIREBASE_API_KEY` at runtime. Set `DAEDA_CHECKOUT_STAGING_PROJECT_ID=daeda-v2-staging` in the storefront environment. Restrict preview access before sharing the URL with testers. [App Hosting environment variables](https://firebase.google.com/docs/app-hosting/configure) · [Deploy from local source](https://firebase.google.com/docs/app-hosting/alt-deploy)
4. Verify the hosted role and checkout workflow from the staging URL. Keep public v2 checkout disabled until the ps.kz handoff is approved.

## Rollback

Before any production cutover, record the current legacy Hosting release, bindings and DNS records for the public domains, the proposed v2 release, and the operator who can restore them. Keep the legacy Hosting release and backend available. Pause cutover if migration parity, staff access, order persistence, retry behavior, or email handoff fails.

1. **Stop v2 checkout.** Set `DAEDA_CHECKOUT_STAGING_PROJECT_ID=disabled` in the affected Functions environment and deploy checkout to that exact v2 project. Apply the same flag to the storefront runtime and roll out that build. Confirm the callable rejects a test submission and the cart offers no checkout. Pause automatic rollouts during recovery.
2. **Restore the storefront.** During staging, use App Hosting's Rollouts view to restore the last verified build or redeploy the last verified source. If production traffic has moved, restore the recorded legacy domain bindings and DNS records, then check the domain, TLS, and old shared links against the legacy site. [App Hosting rollouts](https://firebase.google.com/docs/app-hosting/rollouts)
3. **Preserve and reconcile orders.** Record the time checkout was disabled and preserve Firestore orders. Review receipts created before that time and reconcile them with staff before replaying or recreating an order. Keep staging test orders out of the reconciliation. Restore rules from the last verified revision if the incident concerns permissions.
4. **Rehearse again before enabling checkout.** Repeat the role and retry tests, check one saved staging order end to end, and confirm the ps.kz staff handoff before a new cutover.

During the Spark rehearsal, keep the catalog and orders in place. To roll back a rule change, use the last verified rules source from a clean checkout and run `firebase deploy --only firestore:rules --project daeda-v2-staging`. If no release is suitable and access must be suspended, publish rules that deny all client reads and writes in the staging console. Confirm the staging project ID before publishing and verify guest access after recovery.
