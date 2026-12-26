# Fit Check

Avy's digital closet and daily outfit picker. Part of **The Hideaway** (with Docket and Stack) inside The Avenue.

- Photograph each piece once (front is enough; optional back and tag photos). The background is cut out and the piece is tagged on the phone itself.
- Every morning it reads the weather (Open-Meteo, free) and today's Docket schedule, and builds full outfits from clean clothes. Swap any piece, shuffle, or tap **Wearing this**.
- Laundry: each piece goes to the hamper after its own number of wears; set wash days, tap **Laundry done**.
- Learns taste from what gets worn, swapped and skipped.

## How it's built (all free, no server)
- Static site on GitHub Pages. Plain ES modules, no build step.
- Data lives on the device in the shared Hideaway IndexedDB (`kit/store.js`), with optional backup and sync to Avy's own Google Drive (hidden app-data folder). Photos are stored locally and copied to Drive.
- Background removal: IMG.LY background-removal model, vendored in `vendor/bgremove` (runs in the browser).
- Smart tagging: CLIP via transformers.js (`vendor/transformers`); the model downloads once from Hugging Face and is cached. Falls back to an outline-based guess.
- Brand reading: Tesseract OCR, vendored in `vendor/tesseract`.
- `kit/closet-actions.js`: Fit Check's verbs (`closet.today`, `closet.wore`, `closet.laundry_done`, …), used by Docket and by the Claude inbox (`kit/inbox.js`): when Avy tells Claude "I did laundry today", Claude adds an event to `hideaway-inbox.json` in his Google Drive and Fit Check applies it.
- `?demo` shows a sample closet held in memory only.

No personal data or keys are in this repo.
