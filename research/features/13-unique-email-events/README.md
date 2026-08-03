# Unique Email for Events

- **Tier:** Free
- **Confidence:** High
- **Primary sources:** `01-product-page-calendar-2.md`, `04-zendesk-magic-import-sidekick.md`, `03-sidekick-landing.md`

## Summary

Each Calendar has a unique email address (`{yourdevicename}@ourskylight.com`) created during activation. Adding this address as an event attendee pushes events to Skylight without full calendar sync. The same address also powers Magic Import and Sidekick email ingestion (Plus).

## Capabilities

- Unique device email: `{yourdevicename}@ourskylight.com`
- Add Calendar email as attendee to any external event → appears on Skylight
- Send/forward emails with attachments for Magic Import (Plus)
- Sidekick email import: events, recipes, menus, photos (Plus)
- Device name visible: in-app dashboard top, or device Settings → "How it works"

## How it works (operational)

1. During activation in Skylight app, create unique Calendar email address.
2. **Event ingest (free):** Add `{yourdevicename}@ourskylight.com` as attendee on Google/Outlook/etc. events.
3. **Magic Import/Sidekick (Plus):** Forward emails/PDFs/images to the same address; receive confirmation email when processed.

## Free vs Plus notes

Adding the email as an event attendee is documented as a sync alternative on the product FAQ (tier unclear but not listed as Plus-only). Magic Import and Sidekick email parsing require Calendar Plus.

## Screenshots

- [lp-sidekick-magic-import-hero.png](./screenshots/lp-sidekick-magic-import-hero.png)

## Source evidence

> "Add your Skylight Calendar's unique email address as an attendee to any event" — `01-product-page-calendar-2.md`

> "Your Calendar's email address looks like 'yourdevicename@ourskylight.com'." — `04-zendesk-magic-import-sidekick.md`

> "I can just forward them to my Skylight Calendar, and they'll appear for me." — `03-sidekick-landing.md`