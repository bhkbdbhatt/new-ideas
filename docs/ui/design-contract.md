# Design contract: /goal founder view

2026-12-22

## Reference basis

Reviewed the [GOV.UK task list pattern](https://design-system.service.gov.uk/patterns/complete-multiple-tasks/), [error summary](https://design-system.service.gov.uk/components/error-summary/) and [service unavailable pattern](https://design-system.service.gov.uk/patterns/service-unavailable-pages/) for structure, status wording, focus handling and error presentation. The structure is rebuilt in this project's own visual language. No external branding, logos or assets are copied.

## Screen job and primary action

Let the founder read the study decision, verified progress, production status and next action. Primary action: sign in with the founder credential, then refresh the summary. The page never approves spending, modifies evidence or reveals private identifiers.

## Layout and hierarchy

- One `h1`: "30-day Gujarati AI pilot". `h2` for Decision, Progress, Production and Evidence. No skipped levels.
- Content-first single column, capped at 42rem, centred on wider screens; skip link to `main`; compact service header and footer.
- Decision summary first: plain-language heading, status tag and founder action. Progress as a task list with counts, followed by the production gate and a short note on evidence limits.
- Mobile-first: status rows stack beneath their labels below 40rem; buttons span the available width. Test at 320, 768, 1024 and 1440px.

## Spacing, type and tokens

Spacing uses 0.25rem increments (0.5, 0.75, 1, 1.5, 2, 2.5rem). System font stack, 1.125rem body, 2rem `h1`, 1.5rem `h2`, 1.25rem `h3`, 3px solid focus outline on a #ffdd00 focus background. Semantic tokens: `--ink: #0b0c0c`, `--muted: #505a5f`, `--surface: #ffffff`, `--border: #b1b4b6`, `--link: #1d70b8`, `--error: #d4351c`, `--success: #005a30`, `--tag-blue: #d2e2f1`, `--tag-blue-ink: #144e81`, `--tag-grey: #f3f2f1`, `--tag-grey-ink: #383f43`, `--tag-green: #cce2d8`, `--tag-green-ink: #005a30`, `--tag-red: #f6d7d2`, `--tag-red-ink: #942514`. Status always carries text as well as a tag; colour is never the sole indicator.

## Required states

| State | Presentation |
|---|---|
| Loading | Inline skeleton with `role="status"` and `aria-busy="true"`. |
| Unauthenticated / forbidden | Sign-in form with labelled password input; error summary linked to the field; no sensitive hints. |
| Evidence unavailable (503) | Plain "There is a problem" error summary and bounded retry guidance. |
| Pre-approval | "Awaiting approval" status with a note that the study has not started. |
| Eight decision states | Plain-language label plus the exact API enum and the founder action from the plan. |
| Production hold / founder review | Separate status and explanation; `FOUNDER_REVIEW` never says to start spending. |

## Interaction and accessibility

- Native `<button>` and `<input type="password">` only. No clickable divs, keyboard traps or custom widgets.
- Error summary at the top of `main` with `role="alert"`, heading "There is a problem", links to the failing field, and keyboard focus moved to it. Inline error message matches the summary wording.
- A polite live region announces refresh results without stealing focus.
- Credentials stay in an httpOnly, SameSite=Strict cookie set by the loopback service. Never write tokens to localStorage, sessionStorage, cookies readable by JavaScript, URLs or page markup.
- CSP: `default-src 'self'; style-src 'self'; script-src 'self'; img-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'`. No inline scripts or styles.

## Patterns rejected

Purple or indigo palettes, gradients, maximum-radius cards, generic heroes, uniform card grids, oversized equal padding, decorative shadows, colour-only status, placeholder copy, external fonts or CDN assets, and browser-stored credentials.
