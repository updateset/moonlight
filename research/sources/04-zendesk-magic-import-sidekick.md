# Source: Zendesk Magic Import & Sidekick Help Cluster

- **Primary URL:** https://skylight.zendesk.com/hc/en-us/articles/18039340445211-How-To-Use-Skylight-Magic-Import
- **Related URLs:**
  - https://skylight.zendesk.com/hc/en-us/articles/47278643288091-Email-Events-Recipes-Menus-and-Photos-With-Sidekick
  - https://skylight.zendesk.com/hc/en-us/articles/30561875063707-Skylight-Calendar-Set-Up-Guide
- **Researched:** 2026-07-29
- **Agent:** zendesk-import
- **Article last updated (Zendesk):** March 10, 2026 21:54 (all three articles)

---

## Magic Import — Overview

### Event conversion from heterogeneous inputs

Skylight Magic Import converts inbound content into calendar events and populates them on the Skylight Calendar.

> "Skylight Magic Import is a powerful tool that allows you to convert any email, spreadsheet, PDF, screenshot, or photo of an event flyer into events and have it magically populate in your Skylight Calendar."

Supported input modalities (stated explicitly):

- Email containing text
- Spreadsheets
- PDFs
- Screenshots or images of any document containing event information
- Photos of event flyers

---

## Magic Import — Plus / Subscription Requirement

### Calendar Plus gating

Magic Import is not available on the base Calendar subscription; it requires **Calendar Plus** (also referred to as "Skylight Plus" in Sidekick article).

> "Magic Import is included with Calendar Plus, our premium subscription service."

Sidekick article states the same constraint for the broader Sidekick feature set:

> "This feature is only available with Calendar Plus subscription. If you wish to upgrade to Skylight Plus, please see https://myskylight.com/products/calendar-skylight-plus/"

The Set Up Guide positions Calendar Plus + Sidekick as the upgrade path that unlocks Magic Import alongside other assistant features:

> "Upgrade to Calendar Plus + Sidekick to unlock even more features for your Skylight Calendar! Sidekick, your personal assistant in the Skylight app, simplifies family life by helping you manage tasks like importing events, creating lists, saving recipes, setting up a photo screensaver, planning meals, and using Magic Import to quickly add events from emails—all in one place!"

---

## Magic Import — Email Ingestion Workflow

### Send or forward to device email address

Events are created by emailing content to the Calendar's unique address.

> "Simply send or forward an email with an attachment to your Skylight Calendar's email address."

Email address pattern:

> "Your Calendar's email address looks like '**yourdevicename**@ourskylight.com'."

Device name discovery:

> "Your device's name is located at the top of the in-app dashboard, or in Settings (gear icon) -> 'How it works' on the device."

### Confirmation email on successful processing

After receipt and import, Skylight sends a confirmation.

> "Once your file has been received and imported, you'll receive an email from us confirming that the events have been processed."

The confirmation email also serves as the undo/reversal channel (see Undo section below).

---

## Magic Import — Supported File Types

### Explicitly listed formats

> "We're working to support as many file types as possible, but currently Magic Import works with:"

| Input type | Detail (quoted / paraphrased from source) |
|------------|---------------------------------------------|
| **Email text** | "Emails containing text" |
| **PDF** | "PDFs" |
| **Images** | "Images: .png, .jpg, most major image formats" |
| **Spreadsheets** | "Spreadsheets" |
| **Screenshots / document photos** | "Screenshots or images of any document containing event information" |

Note: Magic Import article emphasizes sending email **with an attachment**; Sidekick article additionally supports body-only text imports (events, recipes, menus) without requiring an attachment.

---

## Magic Import — Subject-Line Category Tagging

### Category assignment via email subject

Imported events can be nested under a Calendar Category by naming it in the subject line.

> "In the subject line of the email you're sending, simply put the name of the Category you'd like the events to be nested under and Magic Import will assign them!"

**Operational rule:** Subject line = Category name (exact name match implied; no comma-syntax documented for Magic Import categories).

---

## Magic Import — Prerequisites (Activation & Time Zone)

### Calendar must be activated

New purchasers cannot use Magic Import until activation is complete.

> "To use Magic Import, you'll need to have activated your Calendar and set up your **Time Zone**."

Set Up Guide activation steps (prerequisite context):

> "In the Skylight app, create your unique Skylight Calendar email address (yourdevicename)@ourskylight.com."
> "Once your email is created, enter the provided activation code directly on your calendar's screen."

### Time zone must be configured

Time zone setup is a hard prerequisite; without it Magic Import "doesn't work" for new owners.

---

## Magic Import — Undo / Reverse Import

### Reverse via confirmation email

If events import incorrectly, the user can undo from the upload confirmation email.

> "Be sure to check your inbox for a confirmation email pertaining to your upload. In that email, you'll find the ability to reverse the import"

Magic Import article does **not** document in-app undo for Magic Import specifically (Sidekick has separate in-app undo — see Sidekick section).

---

## Magic Import — Troubleshooting Incorrect Event Extraction

### Events require visible month and date

> "Check to ensure the event has a month and date visible. Your Skylight won't be able to process events without that information."

### Feature maturity caveat

> "Magic Import is a brand new feature and we're actively working to make it as smooth as possible, but depending on the import, it may not always get everything right!"

### Support escalation

> "If you're still experiencing problems, please contact us: Submit a Help Request / Email vip@myskylight.com"

---

## Sidekick — Overview & Plus Requirement

### Personal assistant in mobile app

Sidekick is the Calendar Plus assistant surfaced in the Skylight mobile app. Email-based import is one of several Sidekick capabilities (events, recipes, menus, photos, lists, meal planning, Magic Import).

Plus requirement (quoted above): Calendar Plus / Skylight Plus subscription required.

---

## Sidekick — Email Ingestion Workflow

### Send to device email address

> "Send an email to your Skylight device email address: **@ourskylight.com** …with the content you want Sidekick to import."

Pattern matches Magic Import: `{yourdevicename}@ourskylight.com` (device-specific prefix).

---

## Sidekick — Email Import Content Types

### Body content (no attachment required)

> "You can include any of the following in the email:"

| Content | Behavior |
|---------|----------|
| **Event description (text)** | Parsed from email body |
| **Recipe (text)** | Parsed from email body |
| **Menu (text)** | Parsed from email body |
| **Recipe URL(s)** | "One or more recipe URLs in the body of the message. Sidekick will include the URL with the imported recipe for reference." |

### Attachment content

| Attachment type | Accepted content |
|-----------------|------------------|
| **PDF** | "One or more PDF attachments containing events or menus." |
| **Images** | "One or more image attachments of events, recipes, menus or photos." |
| **Zip** | "A zip file attachment containing images of recipes or photos." |
| **Spreadsheet** | "Attached spreadsheet files of events or menus." |

Sidekick import scope is **broader** than Magic Import's event-focused list: recipes, menus, and photos are first-class import targets.

---

## Sidekick — Subject-Line Profile Assignment (Events)

### Comma-separated Profile names in subject

> "Assign imported events to a Profile or Profiles by including the Profile names in the subject line of the email. Separate multiple Profile names in the subject line with a comma."

Example:

> "For example assign imported events to the Profiles Jake and Emma with the subject line: **`Jake, Emma`**"
> "The imported events will be assigned to both of the Profiles."

**Operational rule:** Subject = comma-separated Profile name(s) for event assignment.

---

## Sidekick — Subject-Line Menu Name Tagging

### Comma-separated names prefix meal titles

> "Tag imported menus with a name or names by including the names in the subject line of the email. Separate multiple names in the subject line with a comma."
> "The names from the subject line will appear in front of the imported meal titles."

Example:

> "For example, assign the same imported lunch menu to both Emma and Jake with the subject line: **`Jake, Emma`**"
> "After import, the Calendar will show each meal with the names: **Emma, Jake: Grilled Cheese & Chicken Tenders**"

### Per-person menus require separate emails

> "If you need to import different menus for multiple people, each import should be made with a separate email for each person, including that person's name in the subject line and their menu."

---

## Sidekick — Review Past Imports (In-App)

### Navigation path

> "You can review or edit any past imports. To review past imports:"
> "1. Open the Skylight Mobile App on your phone or tablet."
> "2. Tap Sidekick."
> "3. Tap See past imports."

### View import details

> "Tap any past import to open it to see the details of that import."

---

## Sidekick — Undo Import (In-App)

### Undo from import detail screen

> "To undo an import from the details screen, tap **Undo Import**."

This is distinct from Magic Import's email-based "reverse the import" link in the confirmation email.

---

## Sidekick — Troubleshooting Misclassification

### Known misinterpretation patterns

> "Sidekick does its best, but may put your import in the wrong place. Sidekick may misinterpret your import's destination:"

| Scenario | Misclassification |
|----------|-------------------|
| **Photo with incidental date** | "A family photo with a date in the background (from a wall calendar, or an event poster, or a shop sign, etc.) may be interpreted as an event." |
| **School lunch menu** | "A school lunch menu with days may be interpreted as events, not as a menu plan." |
| **Clip art heavy uploads** | "Sidekick can have difficulty interpreting uploads that contain a large amount of clip art." |
| **Missing import** | "If you cannot find your import, try looking in your Photos to see if Sidekick placed your import there." |

---

## Cross-Article Operational Summary

### Email address pattern (both Magic Import & Sidekick)

```
{yourdevicename}@ourskylight.com
```

- Created during Calendar activation in the Skylight app
- Device name visible: in-app dashboard top, or device Settings → "How it works"

### Subject-line semantics (Sidekick / shared email channel)

| Intent | Subject line format | Example |
|--------|---------------------|---------|
| Magic Import category | Category name | *(category name only — no example in source)* |
| Sidekick event → Profile(s) | Comma-separated Profile names | `Jake, Emma` |
| Sidekick menu name tag | Comma-separated names (prefix on meals) | `Jake, Emma` → "Emma, Jake: Grilled Cheese & Chicken Tenders" |

**Collision note:** Magic Import uses subject for **Category**; Sidekick uses subject for **Profile** (events) or **name tags** (menus). Documentation does not clarify disambiguation when both features share the same email address.

### Undo / review matrix

| Feature | Review past imports | Undo mechanism |
|---------|--------------------|----------------|
| **Magic Import** | Not documented in-app | Confirmation email → "reverse the import" |
| **Sidekick** | Mobile App → Sidekick → See past imports | Import detail → "Undo Import" |

### Plus requirement

Both Magic Import and Sidekick email import require **Calendar Plus** (Skylight Plus).

### Prerequisites checklist

1. Download Skylight app and connect Calendar to Wi-Fi
2. Activate Calendar (create device email + enter activation code on device)
3. Set time zone
4. Subscribe to Calendar Plus (for Magic Import / Sidekick)

---

## Support Contacts (from sources)

- Submit a Help Request (Zendesk)
- Email: **vip@myskylight.com**
- Set Up Guide also references **Calendar Concierge Team** for activation/setup

---

## Gaps / Not Documented in These Articles

- Exact spreadsheet formats (`.xlsx`, `.csv`, etc.) not specified
- Magic Import in-app past-import review (only Sidekick documents this)
- Whether Magic Import accepts body-only email text (Sidekick does; Magic Import article says "with an attachment")
- API, mobile-app direct upload, or device-native Magic Import entry points (email-only documented)
- Rate limits, file size limits, or processing time SLAs
- Two-way sync interaction with imported events
- Category vs Profile subject-line conflict resolution
