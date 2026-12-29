# Studio intake: Google Apps Script

Phase 6C of the embedded-studio plan. When someone sends the studio form on
`/studio/contact/`, Netlify stores it, emails you, and runs
[`netlify/functions/submission-created.js`](../../netlify/functions/submission-created.js).
That function posts the inquiry to [`Intake.gs`](Intake.gs), which runs in the
studio Google account and:

1. checks the shared secret and skips submissions it has already filed;
2. matches the client by email in **Clients** (or adds them, with a 3-year
   retention date);
3. creates or reuses the client's Drive folder;
4. works out an estimate from the **Service Pricing Matrix** tab (kept private:
   it is written as a note on the Leads row, never sent to the client);
5. adds a **Leads** row;
6. creates a Gmail **draft** reply labelled `Studio/New`. Nothing is sent
   to a client until you send it.

Once a day it also compares Netlify's form emails with the **Leads** tab and
emails you about any inquiry that was never filed.

Until both Netlify variables below exist, the function does nothing. The
inquiry still reaches Netlify Forms and your email.

## Set up (about 15 minutes)

Use the studio Gmail account for every step.

### 1. Sheet and folder

1. Open the pricing sheet (the one with the **Service Pricing Matrix** tab).
2. In Drive, create a folder for client folders, for example `Studio/Clients`.
   Open it and copy the ID from the address bar: the part after `/folders/`.

### 2. Script

1. In the sheet: **Extensions → Apps Script**.
2. Replace the contents of `Code.gs` with [`Intake.gs`](Intake.gs). Save.
3. **Project settings → Script properties → Add script property**:

   | Property | Value |
   | --- | --- |
   | `INTAKE_SECRET` | a long random string (40+ characters) |
   | `CLIENTS_FOLDER_ID` | the folder ID from step 1 |
   | `BOOKING_URL` | your Calendar appointment schedule link (optional) |
   | `NOTIFY_QUERY` | optional: a Gmail search that finds Netlify's form emails, if the default finds none |

4. Run **setup** once (choose it in the function menu, then **Run**). Approve the
   permissions Google asks for: Sheets, Drive, Gmail and a daily trigger, in this
   account only. It adds the **Leads** and **Clients** tabs and the daily check.
5. Run **testIntake**. Check that a Leads row, a Clients row, a Drive folder and
   a Gmail draft to yourself appeared. Delete them afterwards.

### 3. Web app

1. **Deploy → New deployment → Web app**.
2. **Execute as: Me**. **Who has access: Anyone** (the secret is the lock;
   Netlify calls without a Google sign-in).
3. Copy the **Web app URL**.

### 4. Netlify

**Project configuration → Environment variables → Add a variable**, scoped to
**Functions**:

| Key | Value | Deploy contexts |
| --- | --- | --- |
| `INTAKE_URL` | the web app URL | Production (and, for testing, Branch deploys with a test sheet's URL) |
| `INTAKE_SECRET` | the same string as the script property | same contexts |

Variables apply from the next deploy.

### 5. Test end to end

Send the form on the develop site (with a test sheet) or, after launch, on the
live site. A Leads row and a Gmail draft should appear within a minute. In
Netlify → **Logs → Functions → submission-created** you should see
`studio intake: <id> filed` (the log never contains names or addresses).
`NOT FILED` is followed by the reason; `refused: forbidden` means the two secrets
differ.

### 6. Daily check

In Netlify, send the **studio-inquiry** form's email notification to the studio
Gmail account. Then run **checkMissedInquiries** once: no email means every
inquiry was filed. To prove it works, delete a test row from **Leads** and run it
again. It can't spot a second inquiry from someone who already has a lead.

## Changing things later

- **Goals or services on the website** (`data/site.yaml`, `data/services.json`):
  update `GOALS` at the top of `Intake.gs` (`npm run test:unit` fails until they
  match), then
  **Deploy → Manage deployments → Edit → New version**.
- **Reply wording:** edit `createDraft` in `Intake.gs` and deploy a new version.
- **Rotating the secret:** change it in both places, then redeploy the site.

## Privacy

- Forwarded fields: name, email, organization, goals, services, sizes, budget,
  timeline, message, consent, and the campaign tags of the link used. IP addresses
  and browser details stay in Netlify.
- Data lives in the studio Google account; the privacy notice must name Google
  as a processor before launch (5A.7).
- Retention: Clients rows carry `retain_until` (3 years after last contact,
  decision S7). Review and delete expired rows and folders yearly.

<!-- docs-map:start (generated: edit the map, then npm run docs:build) -->

---

**Keep reading:** [Environments, pull requests and releases](../../docs/deployment/release-process.md)

[Documentation home](../../docs/README.md) · [Commands](../../docs/commands.md)

<!-- docs-map:end -->
