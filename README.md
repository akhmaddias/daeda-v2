# Daeda v2

Daeda v2 uses Next.js, React, TypeScript, Tailwind CSS, shadcn/ui, and Firebase. See the [legacy inventory](docs/legacy-inventory.md) for the source behavior and the [catalog migration runbook](docs/catalog-migration.md) to rehearse an import locally.

## Local development

Use Node.js 24 and npm 11. Run `npm ci` and `npm ci --prefix functions`, then `npm run dev`. The storefront is available at `http://localhost:3000` by default.

Firebase CLI 16 requires Java 25 or later for the emulators. Run `npm run emulators` in a separate terminal for local Auth, Firestore, Storage, and Functions. The Emulator UI is at `http://127.0.0.1:4000`. The scripts target `demo-daeda-v2`, which needs no cloud project or account. `npm run test:emulators` uses disposable emulators and synthetic records to test the import, catalog and image permissions, checkout validation, and order retries.

To browse the migrated menu, keep the emulators running and import a snapshot into the same Firestore instance. Use an absolute path to a snapshot from the [catalog migration runbook](docs/catalog-migration.md).

```sh
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npm run migrate:legacy -- import /path/to/legacy.json
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npm run dev
```

`/menu` opens the daily menu and `/menu?view=week` opens the weekly view. `/delivery#contacts` opens the contacts section on the delivery page. The cart stores selections by business date in the browser.

### Rehearse staff editing and checkout

With the emulators running and the catalog imported, start the storefront with `DAEDA_USE_EMULATORS=1` to enable local sign-in, staff editing, and test checkout. The storefront still reads the catalog from the Firestore emulator.

```sh
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 DAEDA_USE_EMULATORS=1 npm run dev
```

Create local accounts with the seed script. Set `DAEDA_LOCAL_TEST_PASSWORD` to a password of at least eight characters before running it. The accounts are `admin@daeda.test`, `staff@daeda.test`, and `tester@daeda.test`.

```sh
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 node functions/scripts/seed-local-accounts.mjs
```

Sign in through `/login` for catalog editing. `staff` can update schedules, kitchen assignments, and add-ons. `admin` can also create or archive dishes, change item details, upload photos, and edit the saved delivery-time text. Dishes keep their Firestore IDs when edited. For checkout, fill the cart and use the separate tester account. The order is confirmed after Firestore saves it. Checkout uses the current catalog for prices, portions, availability, add-ons, and kitchen assignments. Retrying the same request returns the existing receipt.

## CI and cloud staging

GitHub Actions runs install, lint, TypeScript, production build, and emulator tests. The workflow runs after this repository is pushed to GitHub. No Firebase credentials are required for CI.

Cloud staging requires a separate Firebase project with billing and a connected GitHub repository. In Firebase App Hosting, connect only the staging branch and test this repository's pinned Next.js version with the staging backend. Provision separate Auth, Firestore, and Storage resources. Use staging identities and synthetic data. Restrict staging access before loading any account or catalog export. Never reuse production app settings or the production domain for this environment.

Set `DAEDA_FIREBASE_PROJECT_ID` and `DAEDA_FIREBASE_API_KEY` on the staging storefront using the staging Firebase web app settings. If the staging bucket differs from the default, set `DAEDA_FIREBASE_STORAGE_BUCKET` to the same value in the storefront and Functions environments. Deploy the Firebase rules and Functions to the isolated staging project. Give verified test users the `staff` or `admin` custom claim under `role` for catalog access. Use the separate `checkoutTester: true` claim for checkout testing.

Set `DAEDA_CHECKOUT_STAGING_PROJECT_ID` to the isolated project ID in both the storefront and Functions environment to enable checkout. Leave it unset elsewhere. Use synthetic contact details for stage orders. Saved test orders are in `orders` and can be inspected through the staging Firebase console by authorized project operators. Email delivery is deferred until ps.kz is ready. [Firebase custom claims](https://firebase.google.com/docs/auth/admin/custom-claims)
