# Preventive Care Tracker rebuild

The family medicine reference should be quick to use during a visit for patients of any age. A clinician can look up one question immediately or work through one patient's visit.

## Build order

| Stage | What to try |
| --- | --- |
| Working visual prototype | Walk through a fictional visit on phone and desktop. Try a TSH lookup, an editable date, a missing screening date, Back, the visit summary, and New Patient. Use sample guidance and simulated device unlock for this design review. |
| 1 · Offline core | Use the installed reference, search, manual patient entry, and date calculations offline. Protect the patient view, support visit actions, and copy an editable summary. Verify clinical rules against their sources before use. |
| 2 · On-device text extraction | Paste text or import a PDF or screenshot. Read text locally, including text in images. Show it for review and let the clinician enter relevant details. |
| 3 · On-device note interpretation | Later, suggest relevant facts and orders from the extracted text. Let the clinician correct the draft before applying it. Keep manual entry available throughout. |

## Visit workflow

- Open on Quick Reference with search and links to Vaccines, Screenings, and Labs. Put Patient Visit in its own tab.
- Allow quick reference without patient details. In Patient Visit, offer Quick patient setup with age or date of birth, sex, optional BMI or height and weight, and known risks. Ask about additional risk factors only when relevant. Keep details across sections until cleared.
- Suggest routine care and orders relevant to clearly documented conditions or risk factors.
- When a missing detail could change a recommendation, ask one focused question at a time.
- Keep Previous note separate from Quick patient setup. Reserve paste, PDF, and screenshot import for the on-device import phase. When interpretation becomes available, offer a short review before adding suggested findings to the patient view.
- Quick patient setup also accepts a short typed description. Fill the existing form locally, leave unclear details for review, and wait for Show suggestions before applying the draft.
- Show timing and a short explanation first, with details available on demand.
- Auto-fill the next due date when the timing is supported and let the clinician edit it. For labs, consider the reason for testing, diagnosis, medication changes, and relevant results.
- Show the documented follow-up plan alongside the selected guideline and highlight meaningful differences.
- Let the clinician tap a due date to see the starting event, date, interval, and reasoning behind the calculation.
- When the starting date is missing, show the applicable interval, flag the missing date, and leave the due date blank.
- Group patient results by timing by default, with Due now first, followed by Coming up, Up to date, and Needs verification. Allow switching to groups by category.
- Default Coming up to the next 90 days and let the clinician adjust that window.
- Flag uncertain completion for verification. A mention or order alone leaves completion unconfirmed.
- Let clinicians mark each item as Ordered, Completed, Reconciled, Declined, or Deferred during the visit.
- When the clinician selects Ordered, fill in today's local date. Allow edits, retain the chosen order date when reopening the item, and include it in the visit summary. Keep the order date separate from completion and follow-up dates.
- Offer a concise, editable visit summary for the clinician to review and copy into the electronic health record (EHR).
- Group actions by the original event date. Today's visit includes orders, completions, declines, and deferrals that occurred today. Decline and deferral dates default to the local day and can be backdated.
- Past history includes earlier care, orders, declines, and deferrals with the original date for each. A colonoscopy completed in 2023 and reconciled today appears once in Past history under its completion date. If the event date is missing, flag it for verification.
- Start Upcoming and Past history collapsed with all items checked. Include checked items in copied text even when sections are closed. Let the clinician deselect individual items or whole sections without changing the visit.
- Keep the visit active through pauses. Clear all current patient details, imported material, and visit actions only when the clinician taps New Patient.

## Privacy and offline use

- Keep quick reference open. Require device biometrics or a PIN for patient information. Protect the visit without clearing it when the device locks.
- Process notes entirely on the device, including text extraction and later interpretation. Keep patient data out of guideline update requests.
- After setup, keep the reference, search, schedules, and calculations available without a connection. Check for updates when connected. External links may need a connection.
- New Patient clears the app's current visit. Original files on the device and text already copied outside the app are separate.

## Design and navigation

- Use a clean, minimal layout with soft pastel accents. Follow the device's light or dark appearance setting.
- Default to Sage & Rose. Also offer Vanilla Latte, Strawberry Matcha, Espresso Gold, Dusty Twilight, Rose Quartz, and Sage & Eucalyptus. Each palette supports light and dark appearance independently of layout. Keep clinical status labels and meanings consistent.
- Optimize both layouts for quick use. Place navigation along the bottom on phones and in a sidebar on desktop.
- Use compact rows that expand to show details.
- Support familiar phone gestures, especially the system Back gesture. Back dismisses an open panel first, then returns to the previous screen on the next gesture. Preserve the current visit, search, and scroll position when going back.

## Vaccines

- Let clinicians switch between an age-based schedule chart and individual vaccine cards.
- Cover routine and catch-up schedules across all ages.
- Show additional guidance when pregnancy, immunocompromise, or common chronic conditions affect a patient's recommendations.
- Show ages, eligibility, doses, and intervals up front. Expand a card for brand names, contraindications, and administration details.

## Screenings

- Cover routine cancer, cardiovascular, metabolic, infectious disease, mental health, and other common screenings.
- Include recommended ages and tools for pediatric developmental screening.
- Group alternative methods under one screening. Show each recommended option and its interval when expanded.
- For shared decisions, show a single collapsed “Discuss with patient” row with a count only when known patient details match the criteria for discussion. Keep it closed until tapped and exclude these discussions from the Due now count.
- On expansion, show each topic with a brief reason it applies. Keep further details available on demand.

## Lab reference

- Show common tests first. Make the comprehensive library searchable by test, condition, or medication.
- Keep patient results focused on routine care and tests relevant to the patient's circumstances. Looking up a test alone leaves the patient's recommendations unchanged.
- Cover monitoring for common medications, including levothyroxine, statins, ACE inhibitors, diuretics, and metformin.
- Include brief collection instructions when fasting, time of day, or medication timing matters.

## Clinical sources

- Use USPSTF, CDC, and relevant specialty guidelines.
- When applicable guidelines disagree, use the preferred source for the topic listed below.
- Include the organization, publication year, and a direct link to the guideline with each recommendation.
- When guidance gives no established interval, show “Individualize based on clinical judgment” and leave the guideline date blank.
- Apply clinician edits to follow-up intervals only to the current patient. Keep the reference intervals intact.
- Check for guideline changes automatically and flag them for review before applying them.

| Topic | Preferred source |
| --- | --- |
| Adult preventive screenings | USPSTF |
| Vaccines | CDC/ACIP |
| Pediatric preventive care | AAP/Bright Futures |
| Diabetes | ADA |
| Thyroid | ATA |
| Cardiovascular care | ACC/AHA |
| Kidney disease | KDIGO |
| Women's health | ACOG |
