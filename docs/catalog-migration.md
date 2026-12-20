# Catalog migration rehearsal

Use Node.js 24 and install the workspace dependencies. Save the export outside the repository because it contains legacy image download URLs. The export reads only `menu` and `deliveryTime` from Realtime Database. The import targets the loopback Firestore emulator under `demo-daeda-v2`. Use a fresh emulator for each new snapshot. The two source reads are independent, so coordinate a quiet window with staff if taking a cutover snapshot.

```sh
DAEDA_REHEARSAL_DIR=$(mktemp -d)
export DAEDA_LEGACY_SNAPSHOT="$DAEDA_REHEARSAL_DIR/legacy.json"
npm run migrate:legacy -- export "$DAEDA_LEGACY_SNAPSHOT"
npm run migrate:legacy -- inspect "$DAEDA_LEGACY_SNAPSHOT"
npm run migrate:legacy -- check-images "$DAEDA_LEGACY_SNAPSHOT"
npx firebase emulators:exec --project demo-daeda-v2 --only firestore \
  'npm run migrate:legacy -- import "$DAEDA_LEGACY_SNAPSHOT" && npm run migrate:legacy -- import "$DAEDA_LEGACY_SNAPSHOT"'
```

The image check requests each distinct legacy download URL from the Storage bucket and checks the HTTP response and content type. It reports failures by dish ID and exits with an error if a configured image is unavailable. Keep the original URLs for this rehearsal. An empty image field indicates a dish needs the storefront's fallback image.

On December 18, 2026, two imports of the same live export each matched all 401 source dishes and the saved delivery setting. The catalog contained 520 add-on links. All 161 distinct image URLs served image content, covering 162 dishes. The other 239 dishes had no image URL in the legacy export. See the [staging runbook](staging-and-rollback.md) for the December 19 cloud import and verification.

## Firestore data

| Location | Migrated fields and behavior |
| --- | --- |
| `menuItems/{id}` | Name, category, source order, full and half prices in tenge, image URL, Monday through Sunday availability, and independent kitchen flags. `addonIds` references side dishes in the same collection. `active` covers scheduled dishes and referenced add-ons. Use weekday availability for the daily and weekly displays. |
| `settings/delivery` | `setTime` preserves the exact saved string. An absent legacy value becomes `null`. |

Dish IDs derive from the category and name. They survive retries, array reorder, and edits to prices or schedules. A legacy rename or category move changes that identity, so reconcile those edits against the previous ID before a future cutover. Ambiguous add-on names and duplicate dish identities stop the import before writing. Each import commits the catalog and delivery setting together in one batch and reads both back for verification. The rehearsal supports up to 499 dishes in that batch.

Menu day options use `Asia/Almaty`. `menu.daeda.kz` offers today and tomorrow and defaults to today. Other hosts offer tomorrow only. [Menu day helper](../lib/menu-schedule.mjs)

## Roles

Public visitors and authenticated customers can query active dishes and read the delivery setting. The `staff` and `admin` Firebase Auth custom claims also let users read the full catalog. Staff edits go through the callable menu editor. The `admin` role corresponds to the legacy superuser and can also update the saved delivery-time text and upload catalog photos. Emulator tests supply synthetic claims. Real accounts and their role assignments need separate verification in cloud staging. [Firebase rules testing](https://firebase.google.com/docs/rules/unit-tests) · [Firebase custom claims](https://firebase.google.com/docs/auth/admin/custom-claims)
