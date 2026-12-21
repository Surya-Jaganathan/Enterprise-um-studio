# Enterprise UM Studio — Phase 7: Structured document formatting

Phase 7 incorporates the formatting baseline established with the Solar Roof Top manual and advances the document structure/export workflow.

## Included in this phase
- Section-level selection for Heading 1, Heading 2, Heading 3 and Heading 4.
- DOCX export with Cambria defaults, consistent heading styles, spacing, margins and header/footer text.
- Word TOC field generated from Heading 1–4 styles. Open the exported DOCX in Microsoft Word and update the table of contents to populate page numbers.
- Structured procedure steps using the `[STEP]` marker; Word numbering is used in export.
- Note, Warning and Alert callouts using `[NOTE]`, `[WARNING]` and `[ALERT]` markers.
- Bullet paragraphs using `- ` or `• ` at the start of a line.
- Existing dashboard, project/manual workspace, DOCX import prototype, PDF export, local proofreading and ONLYOFFICE integration scaffold retained.

## Authoring controls
Use the Heading level selector for each section. Use the toolbar to insert a procedure step or callout. Replace the placeholder text after insertion. For imported content, review section levels before exporting.

## Export and TOC notes
DOCX export now writes Word heading styles and a TOC field. In Word, right-click the TOC and select **Update Field → Update entire table**. Page numbers are calculated by Word during field update and pagination.

PDF export remains a basic text-oriented export in this phase; it does not yet reproduce the full Word layout. Full-fidelity PDF should be generated from the formatted DOCX through a document conversion service or ONLYOFFICE/LibreOffice backend.

## Important limitations
- The uploaded Solar Roof Top formatting v1.1 is the visual baseline, not a fully automated layout-matching engine. This phase does not yet reproduce every screenshot, floating image, table geometry, section break, logo placement or complex numbering from the master DOCX.
- ONLYOFFICE still requires a separately hosted HTTPS Docs server and a secure backend. The included backend scaffold is not a production document storage service.
- Proofreading and Microsoft style checks remain deterministic rule-based checks, not full AI proofreading or a complete automated implementation of the Microsoft Manual of Style, Fourth Edition.
- Data remains in browser localStorage in this prototype. Do not upload confidential banking/customer documents until authentication and private storage are implemented.

## Install
```bash
npm install
npm run dev
```

## GitHub Pages
The included workflow builds the Vite `dist` folder. Set repository Settings → Pages → Source to **GitHub Actions**. The Vite base path is `/Enterprise-um-studio/`.

## Grammar proofreading service

The Proofread action has two modes:

1. **Connected grammar service:** when the frontend is built with `VITE_API_BASE_URL` and the backend has `LANGUAGETOOL_API_URL` configured, the backend calls the configured LanguageTool server and returns grammar, spelling and style findings with offsets, paragraph numbers and replacement suggestions.
2. **Local fallback:** when the backend is not configured or the grammar service is unavailable, the browser runs a limited set of local grammar-pattern checks. The interface reports this clearly; it must not be represented as complete grammar proofreading.

### Configure a private or licensed LanguageTool service

- Deploy the Express API in `server/` to a HTTPS backend host.
- Run a private/self-hosted LanguageTool HTTP server, or use an approved/licensed LanguageTool API endpoint.
- Set backend environment variables using `server/.env.example`. In particular, set `LANGUAGETOOL_API_URL` to the private server's `/v2/check` endpoint and `ALLOWED_ORIGIN` to the GitHub Pages origin.
- In GitHub repository **Settings → Secrets and variables → Actions → Variables**, add `VITE_API_BASE_URL` with the HTTPS base URL of the deployed Express backend (without a trailing slash).
- Redeploy the GitHub Pages workflow so Vite embeds the backend base URL.
- Open a manual and run **Proofread**. The result panel must say that the LanguageTool service was used. If it says local pattern checks only, the grammar service is not connected.

The backend limits a single grammar request to 20,000 characters. For longer manuals, run proofreading on smaller sections. Keep API credentials and private service details on the backend only. Do not send confidential banking/customer content to a third-party service unless the bank has approved the processor and data handling.

The public LanguageTool free endpoint is documented for limited, manually initiated use and explicitly asks integrators not to send automated requests. Use a private instance or an approved API plan for application integration.

## Inline images in the editor

- Click at the exact insertion point in the rich-text editor and press **Ctrl+V** to insert a screenshot inline.
- The **Add image** button inserts the selected image at the last saved editor caret.
- Images can also be dropped into the editor.
- Inline image nodes are saved in the section HTML and passed through to DOCX/PDF export.
- Browser-local storage remains subject to quota limits. This prototype does not yet use shared cloud object storage.
