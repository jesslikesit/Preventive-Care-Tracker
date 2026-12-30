# Preventive Care Tracker

An offline-capable family medicine reference with a separate patient visit. Open Quick Reference to browse vaccines, screenings, and labs without patient information. Open Patient Visit for quick setup, timing, care history, and an editable summary.

## Run and build

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

The production build installs its offline resources after the first connected load on HTTPS or localhost. The reference update notice applies to new app releases, including bundled content. Close the app tabs after finishing a visit to let an available update take effect. The Android build uses the existing Capacitor packaging workflow.

To make a self-contained browser file:

```sh
node scripts/standalone.mjs dist/Preventive-Care-Tracker.html
```

## Patient information

The app holds one visit in the current tab's memory. A visit PIN gates the patient view, which locks when the tab is hidden or the clinician selects Lock visit. Quick Reference stays available. The PIN is specific to the current tab. Appearance and saved AI settings persist. The OpenCode branch alias, direct Cloudflare version previews and local development skip the PIN. Production retains it. Reloading or closing the tab loses the visit. Use New Patient to clear the current visit manually. Text copied outside the app is managed by the device and destination.

Quick patient setup accepts manual entry or a short typed description. The parser fills an editable draft on the device and leaves unclear details for review. Previous note supports optional online review of fictional text.

## Reference content

The bundled catalog is a starting set of common topics. Treat item suggestions and calculated dates as prompts for clinician review. Consult linked sources for the current schedule, eligibility, and exceptions. Pediatric and special-case vaccine entries point to the relevant schedules. The app does not adjudicate complex vaccine series. Release updates bundle reviewed content. It currently has no service that monitors each publisher for guideline changes.

## Optional AI review

Use fictional examples only. In Patient Visit, open **Type patient details → AI settings**. Select a provider, enter its API key and model, then tap **Save key and model**. Successful AI requests also save these settings. Check the editable fields before selecting **Show suggestions**. **Fill in fields offline** works without a key or network.

- OpenCode Go defaults to `deepseek-v4.1-flash`. OpenRouter defaults to `openai/gpt-4o-mini`. Both use the app server with fixed provider destinations. Use the hosted Worker or the local development server.
- OpenUncensored requires its official HTTPS base URL and a model ID. Its endpoint must accept OpenAI-compatible Chat Completions with bearer authentication and allow browser access. Requests go directly to that address. Forget the key before changing the address.

**Previous note** accepts pasted text or a plain .txt file up to 12,000 characters. Select **Review previous note**, verify the proposed fields and choose any follow-ups. **Apply to patient chart** fills gaps in the editable visit draft and links selected items under **From previous note**. Check the age and measurements against current information before choosing **Show suggestions**. The visit keeps selected excerpts in memory until cleared. The tracker never places orders or writes to an external medical record.

Under **Previously completed care**, compare each quoted excerpt with the source. Confirm the completion date and select the appropriate method or lab scenario. Unclear dates need manual entry. The app records checked items as reconciled on their original dates and calculates follow-up using eligible schedules and the latest completion. Medication changes require a separate start date. Use **History only** when timing depends on clinical context. Check **Reconciled history** after setup to adjust dates and timing. Existing date overrides take precedence.

Each provider gets its own encrypted record in this browser’s IndexedDB, including a non-exportable encryption key. Anyone with access to this browser profile or scripts running on this origin could use the credentials. Use a trusted private device. **Forget key** removes the selected provider’s saved record. Lock and New Patient preserve saved connections. Clearing browser data, private browsing, storage eviction or changing website addresses can require re-entry. The PIN only gates the visit UI.

For local development, **Use local server settings** runs the same fictional test through the localhost server:

Create a local `.env.local` with these server-only settings:

```dotenv
CARE_AI_BASE_URL=https://api.openai.com/v1
CARE_AI_MODEL=your-model-id
CARE_AI_KEY=your-key
```

The example URL is for a direct OpenAI API account. For OpenCode Go, replace the base URL and model ID with those in its documentation and use the key issued by OpenCode Go. Choose a model that supports the OpenAI-compatible Chat Completions endpoint. Leave `/chat/completions` off the base URL. Restart with `npm run dev` after editing the file. Use the hosted app for AI review. Standalone HTML supports offline entry.
