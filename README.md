# Enterprise UM Studio — Phase 3

This package advances the dashboard prototype with project and manual creation workflows.

## Included
- Create and search projects.
- Create manuals using six entry methods: scratch, existing manual, SRS, screenshots, reference documents and AI-assisted instructions.
- Create, rename and edit manual sections.
- Add reference-file records to a manual.
- Configure document title, product name, bank logo, company logo and footer.
- Basic phrase-based style check.
- Export a manual draft as plain text.
- Browser localStorage persistence.

## Prototype limitations
Data is stored in the current browser only; it is not shared across users or devices. File uploads currently register references but do not extract DOCX/PDF content. AI generation, authentication, cloud database, collaborative editing, DOCX/PDF export and approval workflows are not connected. Do not upload confidential customer or bank information.

## Run locally
`npm install` then `npm run dev`.

## Build
`npm run build`.

GitHub Pages base path is configured for `https://surya-jaganathan.github.io/Enterprise-um-studio/`.
