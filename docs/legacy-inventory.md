# Daeda legacy inventory

This inventory comes from the legacy source. A live inventory requires a read-only export. No production records or staff credentials are included here.

| Area | Existing behavior | Migration checks |
| --- | --- | --- |
| Catalog | Realtime Database `menu` is a shared array. Dishes have name, category, full and half prices, image URL, weekday flags, add-on names, and two independent kitchen flags. | Check duplicate names, unresolved add-ons, missing prices, and image access before assigning stable IDs. Preserve both kitchen flags. |
| Staff | Firebase email/password sign-in. The admin UI distinguishes staff and superusers through an email allowlist. Database and Storage rules grant wider authenticated writes. | Privately verify active accounts and assign explicit roles. Test each role in isolated staging. |
| Delivery | `deliveryTime/setTime` is editable and consumed by a disabled banner. The active delivery page lists 09:00-12:00 for same-day and 12:00-17:00 for next-day. Distance affects delivery fees. Checkout does not enforce those rules. | Preserve the stored setting and display existing delivery information. Defer new enforcement. |
| Ordering dates | `menu.daeda.kz` defaults to today and offers tomorrow. Other hosts default to tomorrow and omit today. Changing the day clears the cart. | Verify both hostname behaviors and use `Asia/Almaty` for business dates. |
| Checkout | Cart lines use dish names and portion labels. Side quantities are independent of dish quantities. A callable sends order emails without persisting orders. | Preserve portion and add-on arithmetic. Test saved orders in staging. Public checkout remains gated on the ps.kz handoff. |

## Existing routes

The deployed Vue router uses hash URLs. The storefront resolves legacy fragments in the browser because fragments are omitted from HTTP requests. Direct aliases also work for the old menu, weekly menu, delivery, contacts, and about URLs.

| Legacy route | Planned destination |
| --- | --- |
| `/`, `/menu` | Daily menu |
| `/menu-week` | `/menu?view=week` |
| `/delivery` | Delivery information and contacts |
| `/contacts` | `/delivery#contacts` |
| `/about` | `/menu` |
| `/cart`, `/korp-eda`, `/snacks` | Same paths on the storefront |
| `/admin`, `/login` | Staff menu tools and sign-in when the v2 Firebase project is configured |
