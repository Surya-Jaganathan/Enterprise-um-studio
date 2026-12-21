# Proofreading and MSTPv4 check coverage

The editor runs two separate local analyses over the current manual text. Both work without a backend, because the rule engine is bundled with the frontend.

## Proofread rules

| Rule ID | Check | Default severity |
|---|---|---|
| PROOF-001 | Repeated words | Error |
| PROOF-002 | Space before punctuation | Error |
| PROOF-003 | Repeated punctuation | Warning |
| PROOF-004 | Multiple consecutive spaces | Suggestion |
| PROOF-005 | Selected common misspellings | Error |
| PROOF-006 | Potential filler words | Suggestion |
| PROOF-007 | Long sentences | Suggestion |
| PROOF-008 | Vague instructions | Suggestion |
| PROOF-009 | Possible passive construction | Review |
| PROOF-010 | Possible article agreement issue | Review |

## MSTPv4 rules

| Rule ID | Check | Default severity |
|---|---|---|
| MSTP-001 | Vague or non-descriptive instruction | Warning |
| MSTP-002 | Potentially unnecessary wording | Suggestion |
| MSTP-003 | Repetitive system-centred phrasing | Review |
| MSTP-004 | Procedure-step punctuation | Suggestion |
| MSTP-006 | All-uppercase heading | Review |
| MSTP-007 | UI label needs verification | Review |
| MSTP-008 | Bullet punctuation consistency | Review |
| MSTP-010 | Heading-level sequence skips a level | Warning |
| MSTP-011 | Heading may use title-style capitalization | Review |
| MSTP-012 | Procedure step may not begin with a direct action | Review |

## How to use the checks

1. Open a manual in the editor.
2. Save the latest section edits.
3. Select **Proofread** or **MSTPv4 check**. They are separate actions.
4. Review each finding's rule ID, severity, paragraph number, excerpt, suggestion and explanation.
5. Edit the source paragraph yourself. No automated finding silently changes the manual.
6. Run the check again to confirm the finding is resolved.

## Important limitations

- These are deterministic editorial checks and pattern detectors. They are not a full grammar engine, a generative-AI review, or a complete machine-readable implementation of every rule in the Microsoft Manual of Style, Fourth Edition.
- Some findings are intentionally marked **Review** because context matters. For example, passive voice can be appropriate, and title-style capitalization may be the exact spelling of a screen label.
- UI names must be verified against the real application. The checker cannot inspect the running banking application.
- Functional accuracy and requirement coverage require comparison with source SRS/BRD/FSD documents. They are not certified by these writing checks.
- For production AI-assisted proofreading, deploy the secure backend, configure a model provider server-side, and retain source text and document data under the application's access controls. Do not place provider secrets in GitHub Pages frontend variables.
- The official content authority remains the user-selected Microsoft Manual of Style, Fourth Edition. The Retail Housing Loan User Manual remains a separate formatting/layout reference.
