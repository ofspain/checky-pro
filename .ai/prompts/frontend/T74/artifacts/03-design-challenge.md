<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T74 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T74 — Create blocked without MFA shows fixed copy |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: a refusal whose cause the SPA cannot know

T74 is the first API-key screen. The visitor types a name and submits. The server answers 201, 400, 403, or 409. The 403 `api-key-not-authorized` means *not a MERCHANT, or no confirmed TOTP* — the SPA cannot tell which. The copy must therefore state the requirement (two-factor authentication is needed for API keys) without diagnosing the visitor's account. That is the constraint that shapes the component, the catalogue and every test.

## 2 · State model

```ts
const [name, setName] = useState('');
const [status, setStatus] = useState<'idle' | 'submitting' | 'rejected' | 'failed' | 'created'>('idle');
const creating = useRef(false);
```

- `idle`: form visible, no outcome.
- `submitting`: request in flight.
- `rejected`: 403, or local blank-name refusal. Renders the fixed requirement copy + MFA link.
- `failed`: 400, 409, 500, transport. Renders the generic failure line.
- `created`: 201. Form is gone; nothing from the body is read or rendered.

A ref guards against double submit, because a second `POST /api-keys` could create a second key.

## 3 · The component

### Create

| Path | What |
|---|---|
| `frontend/src/features/api-keys/ApiKeysScreen.tsx` | The screen |
| `frontend/src/features/api-keys/apiKeyCreationRejectedWithoutMfaShowsFixedCopy.test.tsx` | The named suite |
| `frontend/src/app/ui/TextField.tsx` | A labelled `<input type="text">` primitive |

### Modify

| Path | Change |
|---|---|
| `frontend/src/app/routes.tsx` | Add `API_KEYS_PATH` constant; add to `AUTHENTICATED_ROUTE_PATHS`; attach element |
| `frontend/src/app/ui/index.ts` | Export `TextField` |
| `frontend/src/i18n/catalogue.ts` | Add `apiKeys` section |
| `frontend/src/auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx` | L2 form budget row for `ApiKeysScreen.tsx` |
| `frontend/src/app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` | Update primitive census |
| `frontend/src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` | Add `POST /api-keys` as non-reader |
| `frontend/src/auth/sasRefusalForUnenrolledPrivilegedAccountShowsWrongPasswordCopy.test.tsx` | T28 `PERMITTED_COPY` row(s) for apiKeys keys that mention two-factor |
| Cross-cutting route/screen count suites | Update counts and lists |
| `frontend/src/features/mfa/recoveryCodesRequireAcknowledgement.test.tsx` | Update T74 sentence if it becomes false |

### Do not modify

- `spec/**`, `contracts/**`, `services/**`
- The MFA screen
- T73's suite

## 4 · The `TextField` primitive

**Why a new file rather than a `type` prop:** rule 2 of the design-system layer says the contract attribute (`type`) is set inside and never accepted as a prop. `EmailField`, `PasswordField` and `TotpCodeField` already follow this pattern. A generic `type` prop would put the decision in every consumer's hands.

**Shape:** identical to `EmailField`/`PasswordField` but with `type="text"`, and with optional `aria-invalid` / `aria-describedby` props the screen computes.

## 5 · The request and outcomes

```ts
void createAuthApi(tabSessionBoundary(navigate))
  .POST('/api-keys', { body: { name }, parseAs: 'stream' })
  .then(({ response }) => {
    creating.current = false;
    if (response.status === 201) {
      setStatus('created');
      return;
    }
    setStatus(response.status === 403 ? 'rejected' : 'failed');
  }, () => {
    creating.current = false;
    setStatus('failed');
  });
```

- `parseAs: 'stream'` because the 201 body must not be read (`agents.md:82`).
- The 403 branch does **not** inspect `error.type`; it branches on status alone, because `createApiKey` has only one 403.
- A 403 with no body or an unparseable body still shows the requirement copy.

## 6 · Acceptance criteria design

### AC1 — render and route

- `/app/api-keys` renders a heading, a labelled name field and a submit.
- All are primitives; no bare elements.
- The route is added at `API_KEYS_PATH`, behind the session gate, in the authenticated route set.

### AC2 — request shape

- A blank or whitespace-only name sends nothing and shows a local refusal line.
- A non-blank name sends exactly one `POST /api-keys` with body `{ name }` and bearer header.
- A second submit while one is in flight sends nothing.
- The name is sent as typed (not trimmed), so the server can judge over-long names.

### AC3 — 403 fixed copy

- A 403 shows the requirement copy inside the live region.
- The copy contains a `TextLink` whose destination is `/${MFA_PATH}`.
- Two 403s with different `title`/`detail` render byte-identical copy; neither server string appears.

### AC4 — no cause claimed

- The rendered rejection contains no sentence asserting the visitor lacks two-factor or lacks a role.
- Requirement words are allowed; cause words are forbidden.
- The scan is sentinel-probed.

### AC5 — other failures

- 400, 409, 500 and transport failure each show the generic line, never the requirement copy or link.
- The 409 line does not say "try again" because an inactive account cannot succeed by retrying.

### AC6 — 201 hides the key

- The form is gone.
- A distinctive `plaintextKey` fixture is not found in DOM, storage, URL or console.
- The screen source, comment-stripped, never reads `plaintextKey`.

### AC7 — catalogue and cross-cutting

- Every string comes from `en.apiKeys`.
- T28's `PERMITTED_COPY`, the primitives census, the generated-client census, the L2 form budget and the screen/route counts are updated, not weakened.
- T75–T77 are cited by verification name and present in `tasks.md`.

## 7 · Catalogue keys

```ts
apiKeys: {
  heading: 'API keys',
  nameLabel: 'Name',
  submit: 'Create API key',
  submitting: 'Creating API key…',
  nameRequiredMessage: 'Enter a name for the API key.',
  // A REQUIREMENT, not a cause. True whether the visitor is a USER with MFA or a MERCHANT without it.
  requirementMessage: 'API keys need two-factor authentication on this account.',
  requirementAction: 'Set up two-factor authentication',
  genericFailureMessage: 'The API key could not be created. Try again later.',
}
```

## 8 · Risks and mitigations

| Risk | Mitigation |
|---|---|
| Copy names the cause | AC4 sentinel-probed scan forbids "you do not have" / "lacks" / "missing" |
| 201 body is read | `parseAs: 'stream'`; source scan for `plaintextKey`; fixture searched in DOM/storage/URL/console |
| Double submit creates two keys | Ref guard, not status guard |
| A new primitive weakens the layer | `TextField` follows the existing field pattern; `type` is inside |
| T70's T74 wording rots | Source-pin the sentence in AC7 |
| Route addition shifts screen counts | Update all cross-cutting pins |

## 9 · Open questions resolved

| # | Question | Resolution |
|---|---|---|
| OQ-T74-1 | Backend split of the 403 | Out of scope; screen branches on status alone |
| OQ-T74-2 | T74 and T75 ship together | Acknowledged; T74 hides the key, T75 shows it |
| OQ-T74-3 | R24 / `design.md:131` drift on type | Measured live in Phase 4; fixtures follow measurement |

## 10 · Deviation from the brief

None. The brief's scope and constraints are accepted. This challenge sharpens the primitive justification, the copy shape and the cross-cutting update list.

**Phase 3 complete. The design is ready for Phase 4 freeze and Phase 5-6 implementation.**
