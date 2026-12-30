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

The app holds one visit in the current tab's memory. A visit PIN gates the patient view, which locks when the tab is hidden or the clinician selects Lock visit. Quick Reference stays available. The PIN is specific to the current tab. Only appearance preferences persist. Reloading or closing the tab loses the visit. Use New Patient to clear the current visit manually. Text copied outside the app is managed by the device and destination.

Quick patient setup accepts manual entry or a short typed description. The parser fills an editable draft on the device and leaves unclear details for review. Previous note is reserved for a later on-device import.

## Reference content

The bundled catalog is a starting set of common topics. Treat item suggestions and calculated dates as prompts for clinician review. Consult linked sources for the current schedule, eligibility, and exceptions. Pediatric and special-case vaccine entries point to the relevant schedules. The app does not adjudicate complex vaccine series. Release updates bundle reviewed content. It currently has no service that monitors each publisher for guideline changes.

## Optional API test

Open a blank Quick patient setup, expand **Type patient details**, then select **Connect OpenCode Go**. Enter your API key. The model defaults to `deepseek-v4.1-flash` and can be changed to another OpenCode Go model that supports Chat Completions. **Run fictional sample** sends a built-in example to OpenCode Go, then fills the editable review form.

The key is cleared when you run a test or close its section. It stays out of app storage. The downloaded HTML uses a direct browser request, which may be blocked by the provider. The hosted Cloudflare Worker build and localhost dev server offer a same-origin API route that forwards only the fictional sample, model ID, and key to OpenCode Go. Use an HTTPS deployment to test on a phone. Manual entry and local parsing remain available.

For local development, **Use local server settings** runs the same fictional test through the localhost server:

Create a local `.env.local` with these server-only settings:

```dotenv
CARE_AI_BASE_URL=https://api.openai.com/v1
CARE_AI_MODEL=your-model-id
CARE_AI_KEY=your-key
```

The example URL is for a direct OpenAI API account. For OpenCode Go, replace the base URL and model ID with those in its documentation and use the key issued by OpenCode Go. Choose a model that supports the OpenAI-compatible Chat Completions endpoint. Leave `/chat/completions` off the base URL. Restart with `npm run dev` after editing the file. The standalone HTML and production builds offer the in-app OpenCode Go form and the offline workflow.
