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
