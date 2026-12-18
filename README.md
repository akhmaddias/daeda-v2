# Daeda v2

Daeda v2 uses Next.js, React, TypeScript, Tailwind CSS, shadcn/ui, and Firebase. See the [legacy inventory](docs/legacy-inventory.md) for the source behavior and the [catalog migration runbook](docs/catalog-migration.md) to rehearse an import locally.

## Local development

Use Node.js 24, npm 11, and Java 21. Run `npm ci`, then `npm run dev`. The local shell is available at `http://localhost:3000` by default.

Run `npm run emulators` in a separate terminal for local Auth, Firestore, and Storage. The Emulator UI is at `http://127.0.0.1:4000`. The scripts always target `demo-daeda-v2`, which needs no cloud project or account. `npm run test:emulators` starts a disposable Firestore emulator, rehearses the import with synthetic records, checks catalog and delivery permissions, and shuts down.

## CI and cloud staging

GitHub Actions runs install, lint, TypeScript, production build, and emulator tests. The workflow runs after this repository is pushed to GitHub. No Firebase credentials are required for CI.

Cloud staging requires a separate Firebase project with billing and a connected GitHub repository. In Firebase App Hosting, connect only the staging branch and test this repository's pinned Next.js version with the staging backend. Provision separate Auth, Firestore, and Storage resources. Use staging identities and synthetic data. Restrict staging access before loading any account or catalog export. Never reuse production app settings or the production domain for this environment.

The local baseline has no cloud project mapping or deploy credentials. Functions, staff workflows, and checkout arrive in later steps. SendGrid and ps.kz are outside this phase.
