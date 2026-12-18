# Enterprise UM Studio — Phase 1 & 2 starter

## Included
- React + Vite front-end starter.
- Dashboard and demo project management.
- Six manual creation entry points.
- Manual editor workspace with document outline and editable section content.
- Three-part header preview: bank logo (left), document and loan/product name (centre), company logo (right).
- Independent logo upload previews.
- Preliminary writing-style check panel.
- Microsoft Manual of Style, Fourth Edition implementation summary (`WRITING_STYLE_GUIDE.md`).

## Run locally
Requires Node.js 18 or later.

```bash
npm install
npm run dev
```

## Prototype boundaries
This is a front-end prototype, not a production multi-user system. Authentication, database, role permissions, persistent storage, real rich-text editing, DOCX/PDF import/export, dynamic Word page fields and AI proofread are not connected. The editor's text area and phrase checks are placeholders for the document engine and editorial service.

## Phase 1 integration tasks
1. Configure authentication and invitations.
2. Create PostgreSQL schema for users, roles, projects, membership, manuals, sections, sources, versions, workflow and audit history.
3. Add private object storage and server-side access policies.
4. Implement Administrator, Technical Writer, Reviewer and Approver permissions.
5. Test project and document data isolation.

## Phase 2 integration tasks
1. Pilot ONLYOFFICE Docs or another selected document engine against the actual 133-page Retail Housing Loan master manual.
2. Verify DOCX import/export fidelity: page/section breaks, styles, tables, images, TOC, cross-references, headers, footers and page-number fields.
3. Implement independently configurable bank/company logos and centred document/product titles.
4. Implement confidentiality text and configurable page numbering.
5. Add autosave, version snapshots and conflict handling.
6. Add document-fidelity regression tests.

The uploaded Microsoft Manual of Style is a copyrighted reference. This project contains only an original concise editorial rule summary, not copied book text.
