# Enterprise UM Studio — Phase 4: DOCX import

This release builds on the Phase 3 browser prototype and adds a first working existing-manual import path.

## New in Phase 4
- Import an existing `.docx` file using Mammoth.
- Extract heading levels, paragraphs, numbered/bulleted lists and readable table text.
- Create editor sections from detected headings.
- Show validation feedback when title, project or required file is missing.
- Show an importing state while the DOCX is processed.
- Reject unsupported file types with a clear message instead of silently creating placeholder content.

## Important limitations
- This is a browser-side DOCX content import, not a round-trip fidelity importer.
- Complex page layout, headers/footers, section breaks, floating objects, SmartArt, exact table styling and pagination are not preserved.
- Embedded images are not yet reconstructed in the editor.
- PDF, legacy `.doc`, OCR, AI content extraction and cloud storage are not included in this phase.
- Project/manual data remains in the current browser's localStorage. Do not upload confidential customer or bank data.
- DOCX export and the production Word-style editing engine remain future phases.

## Run locally
```bash
npm install
npm run dev
```

## Build
```bash
npm run build
```

GitHub Pages base path is configured for `/Enterprise-um-studio/`.


## Phase 5 — PDF and DOCX export
- Export the current manual as a `.docx` Word document.
- Export the current manual as a selectable-text `.pdf` file.
- Export the current manual as `.txt`.
- Exports include the manual title, product name, section headings, section text and configured footer.
- The active section's current editor text is included even if Save has not been clicked.

### Export limitations
This first export implementation creates a clean text-based document. It does not yet reproduce the original source document's full Word layout, embedded screenshots, tables, exact styles, logos, section breaks, automatic Word table of contents or complex page numbering. Those require the document-fidelity stage and testing against the 133-page Retail Housing Loan master manual.
