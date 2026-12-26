/// <reference types="node" />
/**
 * `screensRenderThroughDesignSystemPrimitivesOnly` (package.md §8) — task 173, the design system.
 *
 * THE WORD THE TASK STATEMENT TURNS ON IS "Only": the screens *"render through its primitives rather than bare
 * elements"*. A pinned list of screens cannot see a sixth screen; a glob cannot say which files were
 * deliberate. So §6e of the frozen brief freezes BOTH, cross-checked, and this file implements all three parts
 * - two pinned lists, a derived sweep over real source, and a per-file scan - because each alone has a hole.
 *
 * THE NUMBER IN §6e(2) IS A TRAP AND IT IS DISARMED HERE (phase 7 F7, phase 8 I7). The brief says *"after
 * this task there must be thirteen"*. Thirteen is the size of the UNION of the two lists, 5 + 8. The number of
 * files that CONTAIN a lowercase JSX tag is EIGHT, because a render site containing none is the whole point of
 * AC2. `expect(derived).toHaveLength(13)` fails; `toHaveLength(8)` passes while quietly dropping the
 * render-site half of the claim. Three assertions keep both halves: the derived set equals the primitive list,
 * its intersection with the render sites is empty, and the union is thirteen.
 *
 * TASK 174 MADE THE UNION FOURTEEN, and found a hole in the cross-check while doing it. The sweep's
 * `for (const file of bearing)` clause only reaches files the sweep FINDS, and the sweep finds files by
 * lowercase JSX tag. `HomeScreen.tsx` renders entirely through primitives - which is this suite's whole
 * point - so it contains no such tag, and when it was added the sweep said nothing. A screen could be
 * written correctly and never enter `RENDER_SITES`, and the instrument that exists to pin the render sites
 * would have been the last to notice. The clause measured the files least likely to be missing.
 *
 * What closes it is a SECOND derivation that does not go through tags at all: every production file outside
 * `app/ui/` that imports from the barrel is a render site, by definition, because the barrel is the only
 * place the primitives come from. That set is checked against `RENDER_SITES` in both directions below, so a
 * new screen is caught whether or not it ever writes a `<div>`.
 *
 * WHAT ENFORCES AC4 IS `tsc`, NOT THIS FILE (phase 7 F5). `className` and `style` are absent from all eight
 * primitive types, so a screen that styles itself is a compile error - and that is not a developer's
 * discipline, it is measured: `lintRejectsHandWrittenBackendFetch.test.ts`'s end-to-end case runs a real
 * `pnpm run build` and asserts today's sources compile, so the type-level guarantee has a test behind it that
 * this task did not have to write. The scans below are corroboration, written so the rule is READABLE in one
 * place; the case that would actually fail is named in a test of its own so the citation cannot rot.
 *
 * AC9 PRINTS THE COMPUTED RATIO IN EVERY MESSAGE, which is the remaining half of phase 7's F1. All four
 * ratios in `styles.css`'s comments were wrong - one by 73% - while every threshold was met, so the
 * assertions passed and the prose lied. A test that recomputes from the declarations cannot catch a wrong
 * comment; a test that prints what it computed puts the real number in front of the next reader.
 */
import { readdir, readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { act, createRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { encodeQr } from '../features/mfa/qr/encodeQr';
import { build } from 'vite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTHORIZE_STORAGE_KEYS } from '../auth/authorizeRequest';
import { CallbackScreen } from '../auth/CallbackScreen';
import { SignedOutScreen } from '../auth/SignedOutScreen';
import { SignInScreen } from '../auth/SignInScreen';
import { en } from '../i18n/catalogue';
import { createI18n } from '../i18n/i18n';
import { createRateLimitNotice } from '../api/rateLimitNotice';
import { RateLimitNotice } from './RateLimitNotice';
import {
  ActionButton, Banner, Checkbox, ChoiceGroup, ChoiceOption, EmailField, EntryList, FieldList, FieldListItem, FocusHolder, Form, Heading, KeyText,
  PasswordField, Screen, TextField, Timestamp,
  StatusRegion, StepList, TotpCodeField,
  QrSymbol, RecoveryCodeList, SubmitButton, Surface, Text, TextLink,
} from './ui';

// The exchange is stubbed to a promise that never settles, so `CallbackScreen` STAYS on its working state and
// its own DOM can be read. Without this it discards and navigates, and the structure under test is gone
// before the assertion runs.
vi.mock('../auth/codeExchange', () => ({
  exchangeAuthorizationCode: () => new Promise(() => {}),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// This file is frontend/src/app/<name>. `expect.getState().testPath` is used here and works; the REASON
// recorded for it was false, and task 174 measured that rather than inheriting it (phase 8 I5). T41's
// phase 10 wrote that "`import.meta.url` is not a `file:` URL under vitest's jsdom environment, so
// `readFile` rejects it", quoting the error "The URL must be of scheme file". Probed directly under this
// exact config: `import.meta.url` IS `file:///Users/.../<name>`, and `readFile(import.meta.url)` fails
// with ENOENT - it treats the string as a PATH, and no file is literally named `file:///...`. The cause
// was passing a URL where a path was expected; `fileURLToPath(import.meta.url)` works, and
// `homeRouteRendersLandingScreenAndManagesFocus.test.tsx` uses it. Both patterns are correct. The quoted
// error message was never what happens, which is why the note is corrected rather than just dropped.
const appDir = dirname(expect.getState().testPath as string);
const srcDir = dirname(appDir);
const frontendDir = dirname(srcDir);

/** §6e(1), first pinned list: the five files that render a screen. A sixth must be added deliberately. */
const RENDER_SITES = [
  'app/AppShell.tsx',
  // TASK 42 - the authenticated layout, the seventh render site and the second behind the auth gate.
  'app/AuthenticatedLayout.tsx',
  // TASK 174 - the home screen, the sixth render site and the first behind the auth gate.
  'app/HomeScreen.tsx',
  'app/RateLimitNotice.tsx',
  'auth/CallbackScreen.tsx',
  'auth/SignInScreen.tsx',
  'auth/SignedOutScreen.tsx',
  // TASK 43 - the registration screen, the eighth render site and the FIRST under `features/`. It is also
  // the first render site at a third directory level, which is what broke the barrel-import scan below:
  // that scan matched './ui' and '../app/ui' and nothing deeper, so this file was invisible to it while
  // being perfectly visible to the tag sweep. Adding it here is what surfaced that, because the scan's
  // equality is against THIS list.
  'features/account/RegisterScreen.tsx',
  // TASK 47 - the acknowledgement screen, the NINTH render site and the second under `features/`. It needed
  // no change to the barrel-import scan that task 43 had to fix: that scan now matches any depth, so this
  // file was visible to it immediately and the equality below is what demanded this line.
  'features/account/RegisterSentScreen.tsx',
  // TASK 48 - the verification screen, the tenth render site. The first whose visitor arrives from an EMAIL
  // rather than from a link inside the application, which is why it is the first to read a query parameter.
  'features/account/VerifyScreen.tsx',
  // TASK 66 - the MFA enrollment screen, and the first render site under a `features/` folder other than
  // `account/`. It is also the first to render a primitive built from COMPUTED geometry rather than copy.
  // TASK 81 - the admin area's shell, the first under `features/admin/`. Its route element, `AdminRoute`,
  // renders this screen or a redirect and imports no primitive, so it is not a render site.
  // TASK 82 - the account lookup, the first admin OPERATION, rendered by `AdminScreen` for ADMIN only.
  'features/admin/AccountLookup.tsx',
  'features/admin/AdminScreen.tsx',
  // TASK 97 - the audit log, rendered by `AdminScreen` for ADMIN and COMPLIANCE.
  'features/admin/AuditLog.tsx',
  'features/admin/RoleCatalogue.tsx',
  // TASK 95 - the template-creation section, rendered by `RoleCatalogue` with the loaded role names.
  'features/admin/TemplateCatalogue.tsx',
  // TASK 85 - COMPLIANCE's ID-only action form (owner's decision on OQ-T84-4), rendered by `AdminScreen`.
  'features/admin/ComplianceAccountActions.tsx',
  // TASK 74 - the API-key screen, the first under `features/api-keys/`.
  'features/api-keys/ApiKeysScreen.tsx',
  // TASK 98 - the invoices (R31), the first under `features/invoices/` and the first payments screen. Its route
  // element, `InvoicesRoute`, renders it or a redirect and imports no primitive, so it is not a render site.
  // TASK 100 - one invoice, at `invoices/:id` (R31). Its route element, `InvoiceDetailRoute`, is a gate like the
  // list's and imports no primitive.
  // TASK 104 - the create form, rendered by the list screen (L14 lists no create path). Not a screen: no `<Screen>`,
  // no heading, no live region of its own - the list's region announces its lines.
  'features/invoices/InvoiceCreateForm.tsx',
  // TASK 129 - the export form, on the list screen for the same reason, with no live region of its own either.
  'features/invoices/ExportForm.tsx',
  'features/invoices/InvoiceDetailScreen.tsx',
  'features/invoices/InvoicesScreen.tsx',
  // TASK 114 - the signed receipt. Its route element, `ReceiptRoute`, is a gate and imports no primitive.
  'features/invoices/ReceiptScreen.tsx',
  'features/mfa/MfaEnrollmentScreen.tsx',
  // TASK 123 - in-app notifications, at `notifications` (R35). Its own route element: no gate, every signed-in role.
  'features/notifications/NotificationsScreen.tsx',
  // TASK 50 - the resend form, the eleventh render site and the first whose PATH existed, publicly and
  // declared, for a whole task before anything rendered on it. It is also the second file in the bundle to
  // mount a `<Form>`, which is why task 50 had to widen a pin outside this suite entirely: the credential
  // scan in `auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback` matches case-insensitively, so a
  // screen rendering the Form PRIMITIVE counts as a form element there.
  'features/account/ResendVerificationScreen.tsx',
  // TASK 52 - the password-reset request form, the twelfth render site and the THIRD file in the bundle to
  // mount a `<Form>`. Its arrival fired this file's barrel-import equality and nothing else here, which is
  // what task 52's phase 5 predicted: the tag sweep above is untouched because this screen renders no
  // lowercase tag at all, and the key-set pin had already been dealt with two steps earlier.
  //
  // It also fired a pin OUTSIDE this suite, exactly as task 50's entry warns: the credential scan in
  // `auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback` matches `<form` case-INSENSITIVELY, so
  // mounting the primitive counts as a form element there and needs its own allow-list row. Task 52's plan
  // predicted that for the step that attaches the route element, and it was wrong about WHEN: that scan
  // reads production source, so it fired the moment this file existed, with no route attached at all.
  'features/account/PasswordResetRequestScreen.tsx',
  'features/account/ChangePasswordScreen.tsx', // TASK 55 - the first AUTHENTICATED render site.
  'features/account/SessionsScreen.tsx', // 2026-12-24 (owner) - "Sign out everywhere".
  // 2026-12-24 (owner) - merchant access on request: the request screen and its body, and ADMIN's list of requests.
  'features/merchant/MerchantAccessScreen.tsx',
  'features/merchant/MerchantAccess.tsx',
  'features/admin/MerchantRequestsRoute.tsx',
  'features/admin/MerchantRequests.tsx',
  // 2026-12-26 (owner) - the hold queue: its route and its body.
  'features/admin/HeldPaymentsRoute.tsx',
  'features/admin/HeldPayments.tsx',
  'features/account/PasswordResetScreen.tsx',   // TASK 53 - the reset confirmation screen.
] as const;

/**
 * §6e(1), second pinned list: the eight primitives. A ninth must be added deliberately.
 *
 * SEVEN OF THE EIGHT RENDER A LOWERCASE TAG, NOT EIGHT, and the frozen brief's §6e(2) assumed otherwise.
 * `TextLink` renders react-router's `<Link>` - a component tag, which challenge F14 and §6c required of it
 * (`to`, never `href`) - so it bears no lowercase tag of its own. The sweep below therefore pins seven and
 * names the exception, rather than asserting a number that is wrong in the safe direction.
 */
const PRIMITIVES = [
  'ActionButton',
  // TASK 42 - the ninth primitive, the `<header>` banner landmark. Added because the authenticated layout
  // must hold a sign-out control a keyboard user can FIND, and rule 2 of this layer sets `role` inside a
  // primitive and never accepts it from a consumer: a landmark can therefore exist only inside one.
  'Banner',
  // TASK 70 - the SEVENTEENTH, the fourth labelled control, and the first primitive in this layer whose
  // case is grammatical rather than structural. R11's last clause says to show the recovery codes "with an
  // explicit acknowledgement", and *explicit* is the word that decides the shape: an acknowledgement is a
  // STATE the visitor can see and withdraw, not an action they fire once. It sorts here because
  // 'ActionButton' < 'Banner' < 'Checkbox' < 'EmailField'.
  'Checkbox',
  // TASK 104 - the TWENTY-FOURTH and TWENTY-FIFTH, for a merchant's choice of chain (OQ-T104-1). Phase 4 froze ONE
  // `ChoiceField`; Phase 5 found it would render four elements (fieldset, legend, label, input), and split it as T77
  // split the `<dl>`: `ChoiceGroup` is the fieldset and its legend, `ChoiceOption` a label and its native radio.
  'ChoiceGroup',
  'ChoiceOption',
  // TASK 43 - FOUR AT ONCE, which no task before this one has done, and the reason is rule 2 rather than
  // convenience: `type="password"`, `type="submit"` and the `<form>`'s own submit handling are each a
  // contract this layer sets INSIDE a primitive and never accepts from a consumer. A registration screen
  // built out of the nine that existed would have had to render `<form>`, `<label>` and `<input>` itself,
  // which §6e(3) forbids outright - so the alternative to these four files was not a cheaper form, it was
  // no form. `EmailField` and `PasswordField` are two files rather than one parameterised field for the
  // same reason: the type is the contract, and a `type` prop would hand it back to the caller.
  'EmailField',
  // TASK 77 - the API-key list (R25). A labelled list of entries, a description list per record and its
  // label/value pair, and a point in time. Four, and no table: a key's fields are a record, not a grid row.
  'EntryList',
  'FieldList',
  'FieldListItem',
  'FocusHolder',
  'Form',
  'Heading',
  // TASK 75 - one secret token, shown once. Monospace and `break-all` are its contract, MEASURED: the key's
  // base62 secret contains `l`, `I`, `1`, `0` and `O`, and 65 characters hold no break opportunity.
  // 'Heading' < 'KeyText' < 'PasswordField'.
  'KeyText',
  'PasswordField',
  // TASK 66 - the first primitive added since T173 installed this layer, and `index.ts` predicted the
  // occasion: "the first screen that needs one (MFA enrollment, R11-R13, is the likely first) should
  // install it with a real consumer". T66's first draft rendered the <svg> inside features/mfa/ and THIS
  // suite rejected it by name, which is the half of the layer's contract no type can hold.
  'QrSymbol',
  // TASK 68 - the SIXTEENTH, the third this one screen has needed, and the first in the layer that is a
  // LIST. Every primitive before it renders one thing; this one renders one `<li>` per code it is given,
  // and R11's third clause is what required it: ten `Text` elements are ten `<p>` elements, which announce
  // as ten unrelated paragraphs, so a visitor who cannot see the screen cannot tell how many codes there
  // are or when the set ends. `<ul>` announces "list, N items". It sorts here because 'QrSymbol' <
  // 'RecoveryCodeList' < 'Screen'.
  'RecoveryCodeList',
  'Screen',
  'StatusRegion',
  // TASK 105 - the TWENTY-SIXTH: an ordered list of steps with one current, for the payment verification path.
  'StepList',
  'SubmitButton',
  'Surface',
  'Text',
  // TASK 74 - the first free-text field, for an API key's name. A file of its own rather than a `type` prop
  // on `EmailField`, for the reason TASK 43 gave for that pair: the type is the contract. It sorts here
  // because 'Text' < 'TextField' < 'TextLink' ('F' before 'L').
  'TextField',
  'TextLink',
  'Timestamp',
  // TASK 67 - the second primitive this one screen has needed, and the first that is an item from the list
  // of seven `index.ts` names. R11's second clause requires a live code to confirm the enrollment T66
  // begins, so the field is a real consumer arriving with the primitive rather than after it. It sorts last
  // because 'TextLink' < 'TotpCodeField' ('e' before 'o'), and the sortedness pin below is what says so.
  'TotpCodeField',
] as const;

const PRIMITIVE_FILES = PRIMITIVES.map((name) => `app/ui/${name}.tsx`);

/** The one primitive that delegates its element to react-router instead of rendering one (see above). */
const DELEGATES_ITS_ELEMENT = 'app/ui/TextLink.tsx';

/**
 * How many DISTINCT lowercase elements a primitive renders, wherever that is not one (task 43, D3).
 *
 * THE CHALLENGE THAT ADDED THE FIELDS MISSED THIS, and the freeze caught it: a labelled control is two
 * elements, not one. `<input>` alone is a control a screen reader announces without a name, and the
 * association is `<label htmlFor>` - which rule 2 keeps INSIDE the primitive, exactly as it keeps `role`
 * inside `Banner` and `type` inside `ActionButton`. So the field files render two, and the number is pinned
 * per file rather than loosened to "one or two": a third element appearing in either is a change somebody
 * should have to come here and justify.
 *
 * The table's SIZE is pinned too, so a new row is a deliberate edit rather than a quiet one - which is the
 * point of the pin and is why it has now been edited three times.
 *
 * TASK 68 FOUND THE SENTENCE THAT USED TO BE HERE STALE: it said "Three rows is the whole set", written
 * when there were three, while tasks 66 and 67 had since taken it to five without updating it. The pin
 * below was always right; the prose describing it had drifted two rows behind, which is the failure mode
 * this project has recorded as "recited tables are wrong". The number now lives in exactly one place - the
 * assertion - and this paragraph does not repeat it.
 *
 * TASK 68 ALSO SETTLED WHAT THIS TABLE COUNTS, because the Phase 3 challenge got it wrong: it argued that
 * a list primitive rendering a variable number of `<li>` elements could not be pinned here at all. The
 * count is over `new Set(lowercaseJsxTags(source))` - DISTINCT TAGS IN THE SOURCE TEXT - so a `.map()`
 * rendering a hundred items spells `<li` once and `RecoveryCodeList` is an ordinary two-tag row. Nothing
 * in this table has ever counted rendered elements.
 */
const ELEMENT_COUNT_EXCEPTIONS: Readonly<Record<string, number>> = {
  [DELEGATES_ITS_ELEMENT]: 0,
  'app/ui/EmailField.tsx': 2,
  'app/ui/PasswordField.tsx': 2,
  // TASK 74 - a labelled control, a label and an input, for the field pair's reason.
  'app/ui/TextField.tsx': 2,
  // TASK 66 - the FOURTH row, and the deliberate edit this table's size pin exists to force. A QR symbol
  // is an <svg> plus the <path> that draws it, for the same structural reason the field pair is two: an SVG
  // canvas cannot draw without a child shape, just as a control's label is part of the control.
  'app/ui/QrSymbol.tsx': 2,
  // TASK 67 - the FIFTH, and the first since task 43 that is a labelled control rather than a structural
  // pair. `TotpCodeField` is a `<label>` and an `<input>` for exactly the reason the two password-era
  // fields are: the association is `htmlFor`/`id`, which rule 2 keeps inside the primitive.
  'app/ui/TotpCodeField.tsx': 2,
  // TASK 68 - the SIXTH, and the first that is neither a labelled control nor a structural pair. A `<ul>`
  // cannot be a list without an `<li>`, which is the same kind of claim as `QrSymbol`'s: the container and
  // the thing it contains are one semantic unit, and splitting them would produce a primitive that
  // announces "list, 0 items".
  'app/ui/RecoveryCodeList.tsx': 2,
  // TASK 70 - the SEVENTH, and the fourth that is a labelled control. `Checkbox` is a `<label>` and an
  // `<input type="checkbox">`, associated by `htmlFor`/`id` exactly as the three text fields are. What is
  // different is that the input is NESTED inside the label rather than beside it: a checkbox's label
  // belongs on the same row as its box, and a fragment in the screen's flex column would have stacked a
  // 24px square above a sentence. The nesting is what avoids a wrapper `<div>`, which would have made this
  // the first primitive to render THREE elements and spent this table's sized exception on a layout detail.
  'app/ui/Checkbox.tsx': 2,
  // TASK 104 - the ELEVENTH and TWELFTH. `ChoiceGroup` is a `<fieldset>` and its `<legend>`, one unit as a list and
  // its items are; `ChoiceOption` is a `<label>` and the radio `<input>` it wraps, `Checkbox`'s shape exactly.
  'app/ui/ChoiceGroup.tsx': 2,
  'app/ui/ChoiceOption.tsx': 2,
  // TASK 77 - the NINTH and TENTH. `EntryList` is a `<ul>` and its `<li>`s for `RecoveryCodeList`'s reason;
  // `FieldListItem` is a `<dt>` and its `<dd>`, which are one unit the way a label and its control are. Phase 3
  // split the `<dl>` into `FieldList` precisely so no primitive renders three.
  'app/ui/EntryList.tsx': 2,
  // TASK 105 - the THIRTEENTH. `StepList` is an `<ol>` and its `<li>`s, `EntryList`'s shape with an order.
  'app/ui/StepList.tsx': 2,
  'app/ui/FieldListItem.tsx': 2,
};

/**
 * Comments stripped BEFORE any tag is counted, because four of the five render sites discuss `<div>`,
 * `<body>` or `<main>` in prose - `AppShell`'s own header names the `<div>` its primitive renders. A scan that
 * counted those would report the layer broken while it was intact, which is the worse direction: it trains
 * the next person to loosen the scan.
 *
 * `(?<!:)` keeps `https://` out of the line-comment pattern. No render site holds a URL today; the guard is
 * there so that adding one is not a silent change in what this file measures.
 */
function withoutComments(code: string): string {
  return code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(?<!:)\/\/[^\n]*/g, '');
}

/**
 * Every lowercase JSX tag name opened in `code`. A fragment (`<>`) has no name, a component tag starts
 * uppercase, and a spread or an expression is not a tag at all - none of them match, which is challenge F20's
 * requirement and is proved by a control below rather than asserted here.
 */
function lowercaseJsxTags(code: string): string[] {
  // `(?<![A-Za-z0-9_$])` IS LOAD-BEARING AND WAS FOUND BY MEASUREMENT. Without it, a TypeScript generic whose
  // type argument is a lowercase builtin matches: `Promise<string>` in `auth/pkce.ts` and `Set<string>` in
  // `auth/returnTarget.ts` were both reported as rendering a `<string>` element, which put two files that
  // contain no JSX at all into the derived set. A JSX tag's `<` is never preceded by an identifier character;
  // a generic's always is.
  return [...withoutComments(code).matchAll(/(?<![A-Za-z0-9_$])<([a-z][a-zA-Z0-9-]*)(?=[\s/>])/g)]
    .map((match) => match[1] as string);
}

/**
 * Every non-test source file in `src/`, at any depth.
 *
 * SCOPED TO THE WHOLE TREE, NOT TO `app/` AND `auth/` (phase 11, F2). It read two directories until that
 * review pointed out the obvious: §6e's intent is *every* screen, and a later domain directory - a
 * `src/profile/` - would have been invisible to the sweep AND absent from the pinned list, so the
 * cross-check would have passed by knowing about neither. `src/main.tsx` is already outside the old scope.
 */
async function productionFiles(): Promise<string[]> {
  const entries = await readdir(srcDir, { withFileTypes: true, recursive: true });
  const found = entries
    .filter((entry) => entry.isFile() && /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name))
    .map((entry) => relative(srcDir, join(entry.parentPath, entry.name)));
  expect(found.length).toBeGreaterThan(0);
  return found.sort();
}

const read = (relativePath: string) => readFile(join(srcDir, relativePath), 'utf8');

// --- mounting ---------------------------------------------------------------------------------------------

let mounted: { root: Root; container: HTMLElement } | undefined;

/** Mounts one screen inside the providers it needs and nothing else: no `AppShell`, so the only markup in the
 *  container is the screen's own and `querySelectorAll` needs no scoping to get right (T37's lesson). */
async function mount(element: React.ReactElement, path = '/'): Promise<HTMLElement> {
  const container = document.createElement('div');
  document.body.append(container);
  const router = createMemoryRouter([{ path: '*', element }], { initialEntries: [path] });
  const root = createRoot(container);
  await act(async () => {
    root.render(
      <I18nextProvider i18n={createI18n()}>
        <RouterProvider router={router} />
      </I18nextProvider>,
    );
  });
  mounted = { root, container };
  return container;
}

const STATE = 'a-state-this-tab-stored';

beforeEach(() => {
  globalThis.sessionStorage.clear();
});

afterEach(async () => {
  if (mounted) {
    const { root, container } = mounted;
    await act(async () => root.unmount());
    container.remove();
    mounted = undefined;
  }
  globalThis.sessionStorage.clear();
  vi.restoreAllMocks();
});

// ==========================================================================================================
// AC2 / AC3 — the `Only`, in all three parts (§6e)
// ==========================================================================================================

describe('T173 AC2/AC3: only the primitives render bare elements', () => {
  it('pins both lists at the sizes the brief froze, with nothing in both (§6e(1))', () => {
    // SIX SINCE TASK 174, NINE SINCE TASK 47, TEN SINCE TASK 48. The number is pinned rather than derived - a list
    // that counted itself would accept any edit - so each task that adds a screen moves it here,
    // deliberately, once.
    //
    // THIS FILE HOLDS FOUR SEPARATE PINS A NEW SCREEN TRIPS, and task 47 was told about one. Its phase 3
    // named `RENDER_SITES` 8 -> 9 and nothing else; the key-set pin, this length and the union below all
    // failed on the first run after the screen landed. That is the same blind spot the F9 paragraph further
    // down records against task 42, now earned a second time, which is why both notes are left standing.
    // A task adding a screen should expect to edit four lines here, not one.
    //
    // TASK 48 CONFIRMED THE WARNING AND FOUND IT STILL UNDERSTATED. Four lines was right, but its phase 5
    // plan predicted the catalogue step alone would leave the suite green, reasoning about the pin that
    // checks every key is RENDERED. The key-set pin below is set equality against the catalogue itself, so
    // it fires the moment a key exists, rendered or not - two steps earlier than the plan expected.
    // TASK 50 moved it to eleven, and the four lines above went on being right: the catalogue step alone
    // fired the key-set pin two steps before this task's plan expected a red suite, exactly as task 48 said.
    // FOURTEEN at task 55, which attached the first authenticated screen.
    // SIXTEEN at task 74, which attached the API-key screen.
    // SEVENTEEN at task 81, which attached the admin area's screen.
    // EIGHTEEN at task 82, which added the account lookup.
    // TASK 85: nineteen - `ComplianceAccountActions.tsx`, COMPLIANCE's ID-only form (owner's decision, OQ-T84-4).
    // TASK 93: twenty - `RoleCatalogue.tsx`, ADMIN's role-creation section.
    // TASK 95: twenty-one - `TemplateCatalogue.tsx`, ADMIN's template-creation section.
    // TASK 97: twenty-two - `AuditLog.tsx`, the audit trail ADMIN and COMPLIANCE share.
    // TASK 98: twenty-three - `InvoicesScreen.tsx`, a merchant's invoices.
    // TASK 100: twenty-four - `InvoiceDetailScreen.tsx`, one invoice and its shortfall.
    // TASK 104: twenty-five - `InvoiceCreateForm.tsx`, the create form on the list screen.
    // TASK 114: twenty-six - `ReceiptScreen.tsx`, the signed receipt.
    // TASK 123: twenty-seven - `NotificationsScreen.tsx`, the in-app notifications.
    // TASK 129: twenty-eight - `ExportForm.tsx`, the transaction export on the list screen.
    // 2026-12-24 (owner): twenty-nine - `SessionsScreen.tsx`, "Sign out everywhere".
    // 2026-12-24 (owner): thirty-three - merchant access on request: the request screen and its body, ADMIN's list and its route.
    // 2026-12-26 (owner): thirty-five - the hold queue and its route.
    expect(RENDER_SITES, 'the render-site list changed size without the brief changing').toHaveLength(35);
    // FIFTEEN at task 67, which added `TotpCodeField` for R11's confirm step.
    // SEVENTEEN at task 70, which added `Checkbox` for R11's last one.
    // EIGHTEEN at task 74, which added `TextField` for an API key's name.
    // NINETEEN at task 75, which added `KeyText` for the key itself.
    // TWENTY-THREE at task 77: `EntryList`, `FieldList`, `FieldListItem`, `Timestamp`.
    // TWENTY-FIVE at task 104: `ChoiceGroup`, `ChoiceOption`.
    // TWENTY-SIX at task 105: `StepList`.
    expect(PRIMITIVES, 'the primitive list changed size without the brief changing').toHaveLength(26);
    expect(new Set(PRIMITIVES).size).toBe(PRIMITIVES.length);
    expect(PRIMITIVES, 'the primitive list is not sorted, so a duplicate is easy to miss')
      .toEqual([...PRIMITIVES].sort());
    const both = PRIMITIVE_FILES.filter((file) => (RENDER_SITES as readonly string[]).includes(file));
    expect(both, 'a file is in both lists, so the sweep below cannot say which rule applies').toEqual([]);
  });

  // TASK 68 TOOK THE NUMBER OUT OF THIS TITLE. It said "exactly twelve" while the assertion inside said
  // fourteen - stale since T66 added the thirteenth primitive and T67 the fourteenth, because a count
  // written into a sentence has nothing to make it move. The count now appears once, in the assertion that
  // enforces it. "Not twenty-one" stays, because that is the number of production files and the point of
  // the case is that only a minority of them may bear an element.
  it('finds exactly the primitives bearing a lowercase tag, in all of src/ — not twenty-one (§6e(2), I7, F2)', async () => {
    const files = await productionFiles();
    const bearing: string[] = [];
    for (const file of files) {
      if (lowercaseJsxTags(await read(file)).length > 0) bearing.push(file);
    }

    // (a) the derived set is the primitive list MINUS the one that delegates to react-router. A ninth
    // primitive, or a helper anywhere under app/ or auth/ that renders a bare element, fails here.
    const expectedBearers = PRIMITIVE_FILES.filter((file) => file !== DELEGATES_ITS_ELEMENT);
    // TASK 66 raises this to 13: QrSymbol is the thirteenth primitive and the twelfth that bears its own
    // element. The count is pinned rather than derived so that a primitive quietly delegating its element -
    // the way TextLink does, legitimately - cannot pass unnoticed.
    // TASK 67 raises it to 14 with `TotpCodeField`, which bears its own `<label>` and `<input>`.
    // TASK 68 raises it to 15 with `RecoveryCodeList`, which bears a `<ul>` and an `<li>`.
    // TASK 70 raises it to 16 with `Checkbox`, which bears a `<label>` and the `<input>` it wraps.
    // TASK 74 raises it to 17 with `TextField`, which bears a `<label>` and an `<input>`.
    // TASK 75 raises it to 18 with `KeyText`, which bears a `<p>`.
    // TASK 77 raises it to 22: `EntryList`, `FieldList`, `FieldListItem` and `Timestamp` each bear their own.
    // TASK 104 raises it to 24: `ChoiceGroup` (fieldset, legend) and `ChoiceOption` (label, input).
    // TASK 105 raises it to 25: `StepList` (ol, li).
    expect(expectedBearers, 'the exception list grew: more than one primitive renders no element of its own')
      .toHaveLength(25);
    expect(bearing.sort(), 'a file outside app/ui/ renders a bare element, or a primitive stopped rendering one')
      .toEqual([...expectedBearers].sort());
    // and the exception is the one named, for the reason named: a component tag, not a bare element.
    const delegate = await read(DELEGATES_ITS_ELEMENT);
    expect(lowercaseJsxTags(delegate), `${DELEGATES_ITS_ELEMENT} now renders an element of its own`).toEqual([]);
    expect(delegate, `${DELEGATES_ITS_ELEMENT} no longer renders the router's Link`).toMatch(/<Link\s/);
    // (b) and no render site is in it. This is the half a `toHaveLength` on the derived set silently drops.
    expect(bearing.filter((file) => (RENDER_SITES as readonly string[]).includes(file)),
      'a render site renders a bare element').toEqual([]);
    // TASK 68 TOOK THIS TO 31, NOT 34, AND THE FREEZE PREDICTED 34. The error was reading "the union of
    // the two pinned lists" as the two CATALOGUE lists and adding T68's four keys. It is RENDER_SITES
    // union PRIMITIVE_FILES: fifteen render sites, which T68 does not change because MfaEnrollmentScreen
    // has been one since T66, plus sixteen primitives. One new primitive, one more file in the union. The
    // third site in this suite the freeze named wrongly, and the third found in a second by running it.
    // (c) and the union of THE TWO PINNED LISTS is the thirteen the brief names. Not the union involving
    // `bearing`: that is 12, because `TextLink` bears no tag. I7's trap has a second floor, and I fell
    // through it writing the case that disarms the first - thirteen is a statement about what the two lists
    // DECLARE, never about what the sweep FINDS.
    // TWENTY-TWO SINCE TASK 47, and the sweep below still finds TWELVE: `RegisterSentScreen` renders no
    // lowercase tag of its own, so it joins the DECLARED union without joining the files that bear a tag.
    // That is the second floor of I7's trap holding exactly as the comment above predicted - the two numbers
    // are allowed to move apart, and this one moved alone.
    //
    // TWENTY-FOUR SINCE TASK 50, AND THE SWEEP STILL FINDS TWELVE - the third time this has happened and the
    // second in a row, so it is the pattern rather than an exception. `ResendVerificationScreen` composes
    // primitives only, so it is a declared render site that bears no tag. The name of this case still says
    // twelve, and that is not stale: the twelve is a statement about the SWEEP, and only the union below
    // counts declarations. A task that bumped both numbers together would have broken the distinction the
    // comment above exists to protect.
    // TASK 70 TAKES IT TO 32, AND THIS IS THE FIRST TASK IN THE LINEAGE TO ARRIVE WITHOUT GUESSING. T68's
    // freeze predicted 34 and measured 31; T70's freeze made "every census number is derived from a failing
    // assertion, never typed from a prediction" a frozen decision BECAUSE of that, and its plan predicted
    // 32 while refusing to write it until this line printed it. One new primitive, one more file in the
    // union, and `RENDER_SITES` unchanged: `MfaEnrollmentScreen.tsx` has been a render site since T66.
    expect(new Set([...PRIMITIVE_FILES, ...RENDER_SITES]).size,
      // TASK 74 TAKES IT TO 34, read from the failing line: one primitive (`TextField`) and one render site
      // (`ApiKeysScreen.tsx`), and neither file is in the other list.
      // TASK 75 TAKES IT TO 35: one primitive (`KeyText`); `ApiKeysScreen.tsx` was already a render site.
      // TASK 77 TAKES IT TO 39: four primitives; `ApiKeysScreen.tsx` was already a render site.
      // TASK 81 TAKES IT TO 40, read from the failing line: one render site (`AdminScreen.tsx`), no primitive.
      // TASK 82 TAKES IT TO 41: one render site (`AccountLookup.tsx`), no primitive.
      // TASK 85 TAKES IT TO 42: one render site (`ComplianceAccountActions.tsx`), no primitive.
      // TASK 93 TAKES IT TO 43: one render site (`RoleCatalogue.tsx`), no primitive.
      // TASK 95 TAKES IT TO 44: one render site (`TemplateCatalogue.tsx`), no primitive.
      // TASK 97 TAKES IT TO 45: one render site (`AuditLog.tsx`), no primitive.
      // TASK 98 TAKES IT TO 46: one render site (`InvoicesScreen.tsx`), no primitive.
      // TASK 100 TAKES IT TO 47: one render site (`InvoiceDetailScreen.tsx`), no primitive.
      // TASK 104 TAKES IT TO 50: one render site (`InvoiceCreateForm.tsx`), two primitives (`ChoiceGroup`, `ChoiceOption`).
      // TASK 105 TAKES IT TO 51: one primitive (`StepList`); `InvoiceDetailScreen.tsx` was already a render site.
      // TASK 114 TAKES IT TO 52: one render site (`ReceiptScreen.tsx`), no primitive.
      // TASK 123 TAKES IT TO 53: one render site (`NotificationsScreen.tsx`), no primitive.
      // TASK 129 TAKES IT TO 54: one render site (`ExportForm.tsx`), no primitive.
      // 2026-12-24 (owner) TAKES IT TO 55: one render site (`SessionsScreen.tsx`), no primitive.
      'the union of the two pinned lists is no longer sixty-one').toBe(61);
    // and every file the sweep found is in one of them, which is the cross-check §6e(2) actually asks for.
    for (const file of bearing) {
      expect([...PRIMITIVE_FILES, ...RENDER_SITES], `${file} renders an element and is in neither list`)
        .toContain(file);
    }
  });

  it('names every file that imports the primitive barrel, tags or not (task 174)', async () => {
    // THE HOLE THE TAG SWEEP LEFT. Nothing here counts tags: a file that consumes the design system imports
    // it, and that import is visible whether the file renders `<div>` or nothing but primitives. Both
    // directions are asserted, because each catches a different mistake - a screen added without being
    // pinned, and a pin left behind after a screen is deleted.
    const candidates = (await productionFiles()).filter((file) => !file.startsWith('app/ui/'));
    const importers: string[] = [];
    for (const file of candidates) {
      // The barrel is reached as './ui' from `app/` and '../app/ui' from anywhere else. A deep import of a
      // single primitive would be a different shape, and is not matched on purpose: `index.ts` is the
      // published surface and a file that went around it is a violation this suite already pins elsewhere.
      // `(?:\.\.\/)+` RATHER THAN ONE `../`, FOUND BY MEASUREMENT IN TASK 43. The old pattern named exactly
      // two depths - `./ui` from `app/` and `../app/ui` from `auth/` - so the first screen one level deeper
      // (`features/account/`) imported the barrel as '../../app/ui' and this scan could not see it. It was
      // not a failing case: the equality passed while silently measuring one file fewer, which is the
      // direction that trains nobody. Any depth now matches.
      if (/from '(\.\/ui|(?:\.\.\/)+app\/ui)'/.test(withoutComments(await read(file)))) importers.push(file);
    }

    expect(importers.sort(), 'a file consumes the design system and is not a pinned render site')
      .toEqual([...RENDER_SITES].sort());

    // CONTROL. The assertion above is an equality between two lists, and an equality passes just as well
    // when the left side is empty and the right one is too - so it has to be shown that this derivation
    // finds anything at all, and that it is not simply reproducing the pinned list by accident.
    expect(importers.length, 'the import scan found nothing, so the equality above is vacuous')
      .toBeGreaterThan(0);
    expect(importers, 'the scan cannot see a screen that renders only primitives - the hole it exists to close')
      .toContain('app/HomeScreen.tsx');
  });

  it('renders no lowercase JSX tag in any of the seven render sites (§6e(3))', async () => {
    for (const site of RENDER_SITES) {
      const tags = lowercaseJsxTags(await read(site));
      expect(tags, `${site} renders ${tags.join(', ')} itself instead of a primitive`).toEqual([]);
    }
  });

  it('imports the primitives only from the barrel, in every render site', async () => {
    for (const site of RENDER_SITES) {
      const code = await read(site);
      const deep = [...code.matchAll(/from '[^']*\/ui\/([A-Za-z]+)'/g)].map((match) => match[1]);
      expect(deep, `${site} imports ${deep.join(', ')} by deep path rather than from the barrel`).toEqual([]);
    }
  });

  it('CONTROL: the sweep catches a planted bare element in a render site', () => {
    const planted = [
      "import { Heading, Screen } from '../app/ui';",
      'export function Planted() {',
      '  return (',
      '    <Screen>',
      '      <Heading>hello</Heading>',
      '      <div className="oops">a bare element</div>',
      '    </Screen>',
      '  );',
      '}',
    ].join('\n');
    expect(lowercaseJsxTags(planted)).toEqual(['div']);
  });

  it('CONTROL: the sweep flags no fragment, component tag, spread or expression (challenge F20)', () => {
    const innocent = [
      'export function Innocent({ rest }: { rest: object }) {',
      '  return (',
      '    <>',
      '      <Screen {...rest}>',
      '        <Heading>{`a template ${1 < 2 ? "yes" : "no"}`}</Heading>',
      '        <Text>{2 > 1 && "and"}</Text>',
      '      </Screen>',
      '    </>',
      '  );',
      '}',
    ].join('\n');
    expect(lowercaseJsxTags(innocent),
      'the scan flags a shape that is not a lowercase tag, so it would force a screen to be loosened')
      .toEqual([]);
  });

  it('CONTROL: the sweep reads code, not prose — a comment naming <div> is not a tag', () => {
    const commented = [
      '/** The shell is a <div>, and <main> belongs to Screen. */',
      '// A <section> would be wrong here.',
      'export const url = "https://example.test/x";',
      'export function Commented() { return <Surface>{null}</Surface>; }',
    ].join('\n');
    expect(lowercaseJsxTags(commented),
      'prose mentioning an element is counted as rendering one, which would report an intact layer as broken')
      .toEqual([]);
    expect(withoutComments(commented), 'a URL inside a string was eaten with the line comments')
      .toContain('https://example.test/x');
  });

  it('gives each primitive exactly one element to render, which is its whole job', async () => {
    for (const file of PRIMITIVE_FILES) {
      const tags = new Set(lowercaseJsxTags(await read(file)));
      const expected = ELEMENT_COUNT_EXCEPTIONS[file] ?? 1;
      expect([...tags], `${file} renders ${[...tags].join(', ') || 'nothing'} rather than `
        + `${expected === 0 ? 'delegating to a component' : `exactly ${expected} element(s)`}`)
        .toHaveLength(expected);
    }
    // The table is exact in both directions: every row names a real primitive, and its size is the pin that
    // makes a fourth exception deliberate. A row for a file that no longer exists would silently excuse
    // nothing while reading as though it excused something.
    expect(Object.keys(ELEMENT_COUNT_EXCEPTIONS).sort(), 'the exception table names a file that is not a primitive')
      .toEqual(Object.keys(ELEMENT_COUNT_EXCEPTIONS).filter((file) => PRIMITIVE_FILES.includes(file)).sort());
    // EIGHT at task 74: `TextField` is a label and an input.
    // TEN at task 77: `EntryList` and `FieldListItem`.
    // TWELVE at task 104: `ChoiceGroup` and `ChoiceOption`.
    // THIRTEEN at task 105: `StepList`.
    expect(Object.keys(ELEMENT_COUNT_EXCEPTIONS), 'the one-element exception table changed size').toHaveLength(13);
    // And the two field rows are the LABELLED pair specifically, which is what makes the number two rather
    // than an arbitrary loosening: each renders its own `<label>` and its own control.
    // TASK 67 adds the third. This list stays hardcoded rather than deriving from the excusal table,
    // because the table also holds `QrSymbol` and `TextLink`, whose two elements are NOT a label and a
    // control - deriving would make this case assert the wrong pair for them.
    // TASK 70 ADDS A FOURTH, AND IT BELONGS IN THIS LOOP RATHER THAN BESIDE IT. `Checkbox` is a labelled
    // control like the three above - the pair is a `<label>` and an `<input>`, associated by `htmlFor`/`id`
    // - and the order claim holds for it too, though for a different reason. A text field's label sits
    // ABOVE its control, so source order and visual order are the same thing; a checkbox's label sits
    // BESIDE its box, and the way this file gets both is by nesting the input inside the label. So the
    // label is still first in source, and what the visitor sees is still box-then-sentence. Leaving it out
    // of this loop would have left a hardcoded list reading as though it covered every labelled control,
    // which is the defect `I3`/`F3` recorded against the loop below this one.
    // TASK 104 adds `ChoiceOption`, a label and its radio, nested as `Checkbox` is. Last, not sorted: T70's suite
    // reads `Checkbox` and `EmailField` as neighbours in this line.
    for (const field of ['app/ui/Checkbox.tsx', 'app/ui/EmailField.tsx', 'app/ui/PasswordField.tsx',
      'app/ui/TextField.tsx', 'app/ui/TotpCodeField.tsx', 'app/ui/ChoiceOption.tsx']) {
      const tags = lowercaseJsxTags(await read(field));
      expect([...new Set(tags)].sort(), `${field} is excused two elements but they are not a label and a control`)
        .toEqual(['input', 'label']);
      // AND IN THAT ORDER (phase 11, F6). `htmlFor`/`id` associates them whatever the order, so this is not
      // the association being re-checked: it is that the visible order matches the reading order, which is
      // what a sighted keyboard user tabbing down the form sees and what a label-after-control layout
      // quietly inverts. `lowercaseJsxTags` returns them in source order, so the first is the claim.
      expect(tags[0], `${field} renders its control before its label`).toBe('label');
    }
  });

  it('gives NO primitive a length cap of its own, because the attribute counts the wrong unit (T44)', async () => {
    // R1's bound is TWELVE TO 128 CODE POINTS and `maxLength` is counted in UTF-16 UNITS, so the attribute
    // cannot express the rule it looks like it expresses: `maxLength={128}` truncates a valid 128-code-point
    // passphrase of emoji to 64 characters, and it does so BEFORE any handler runs, so the advisory check
    // would then measure a value the visitor never typed. It would also BLOCK, and R1 makes the client's
    // check advisory - the server is the authority.
    //
    // EVERY PRIMITIVE, NOT THE TWO FIELDS THAT EXIST TODAY (phase 7 F3, phase 8 I3). This loop ran over a
    // hardcoded `['app/ui/EmailField.tsx', 'app/ui/PasswordField.tsx']` while the comment claimed it stopped
    // the attribute reaching "a field a later task adds" - which was false in the direction that matters,
    // because it told the next reader the hazard was handled. A `TextAreaField` or a `SearchField` would
    // have been invisible on the day it landed. `PRIMITIVE_FILES` is the list the file already pins BY SIZE,
    // so a new primitive joins this scan the moment it joins the layer, and there is no second list to keep.
    //
    // THE MATCH IS DELIBERATELY BROAD - the bare word, not `maxLength=`. A forbidden-token scan is the one
    // place where breadth is the safe direction: the narrow form would miss `{...{maxLength: 128}}`, a
    // `const cap = { maxLength }`, and a prop forwarded under another name, while the cost of breadth is a
    // loud failure on an identifier like `maxLengthHint` that nobody has written and that would want a
    // second look anyway. `withoutComments` is what lets the paragraph above exist in a primitive's own
    // header without tripping it (its control is above).
    for (const file of PRIMITIVE_FILES) {
      const code = withoutComments(await read(file));
      expect(code, `${file} caps its own length, in UTF-16 units rather than code points`)
        .not.toMatch(/maxLength/i);
      expect(code, `${file} floors its own length, in UTF-16 units rather than code points`)
        .not.toMatch(/minLength/i);
    }
  });

  it('CONTROL: the length-cap scan can SEE a cap — the negative above is not self-proving (T44)', () => {
    // THIRTEEN FILES ASSERTING THAT SOMETHING IS ABSENT, and until this case existed the only thing that
    // could tell a live scan from a dead one was a mutation run. T42's AC11 was vacuous from the day it was
    // written for exactly that reason: a negative assertion with no positive proof passes whether the
    // instrument works or not. The harness's TR32 and TR35 are the end-to-end proof; this is the one that
    // travels with the file, and it fails the moment somebody "tidies" the regexes into something narrower.
    const capped = 'export function F() {\n  return <input type="text" maxLength={128} minLength={12} />;\n}';
    expect(withoutComments(capped)).toMatch(/maxLength/i);
    expect(withoutComments(capped)).toMatch(/minLength/i);
    // AND THE BREADTH IS THE POINT (phase 7 F5, phase 8 I4, declined deliberately). A narrower
    // `\bmaxLength\s*=` matches the JSX attribute above and MISSES both shapes below, each of which caps a
    // field just as effectively. That is why the scan matches the bare word.
    expect(withoutComments('const extra = { maxLength: 128 };\nexport const F = () => <input {...extra} />;'))
      .toMatch(/maxLength/i);
    expect(withoutComments('export const F = ({ maxLength }: Props) => <input maxLength={maxLength} />;'))
      .toMatch(/maxLength/i);
    // The other direction, so the scan is not simply matching everything: a file with no cap does not match.
    expect(withoutComments('export const F = () => <input type="text" />;')).not.toMatch(/maxLength|minLength/i);
  });

  it('CONTROL: a string literal holding a tag IS counted — the known limit of a text scan (F11)', () => {
    // Recorded as a limitation rather than fixed. The scan reads source text, not an AST, so a file holding
    // the STRING "<div>" would be reported as rendering one. No file in the package does, and the honest
    // move is to pin the behaviour so the next person meets it as a documented edge rather than a mystery -
    // narrowing the pattern further to exclude strings is how a sweep goes blind (see the generic control).
    expect(lowercaseJsxTags('export const sample = "<div>";'),
      'the scan silently started ignoring string contents, which is a wider hole than the one it closes')
      .toEqual(['div']);
  });

  it('CONTROL: a TypeScript generic is not a tag, in either direction', () => {
    // The hole this closes was real, not hypothetical: `Promise<string>` and `Set<string>` put two files with
    // no JSX into the derived set before the lookbehind was added.
    expect(lowercaseJsxTags('async function f(): Promise<string> { return new Set<string>().size + ""; }'))
      .toEqual([]);
    expect(lowercaseJsxTags('const node = <span>text</span>;'), 'the lookbehind now hides a real tag')
      .toEqual(['span']);
    expect(lowercaseJsxTags('return (\n  <div>\n    <p />\n  </div>\n);'))
      .toEqual(['div', 'p']);
  });
});

// ==========================================================================================================
// AC4 — className and style are absent from the TYPES; tsc is the instrument, this is the readable copy
// ==========================================================================================================

/** The type argument of `forwardRef<Ref, Props>(`, which is where a stylable prop would have to be declared. */
function propsType(code: string): string {
  const start = code.indexOf('forwardRef<');
  expect(start, 'the primitive no longer uses forwardRef, so this scan measures nothing').toBeGreaterThan(-1);
  const end = code.indexOf('>(', start);
  expect(end).toBeGreaterThan(start);
  return code.slice(start, end);
}

describe('T173 AC4: no primitive accepts a class or a style', () => {
  it('declares neither className nor style in any of the eight prop types', async () => {
    for (const file of PRIMITIVE_FILES) {
      const props = propsType(await read(file));
      expect(props, `${file} accepts a className, so a screen can style itself`).not.toMatch(/className/);
      expect(props, `${file} accepts a style, so a screen can style itself`).not.toMatch(/\bstyle\b/);
    }
  });

  it('keeps every className literal on one line (phase 7 F6, phase 8 I5)', async () => {
    for (const file of PRIMITIVE_FILES) {
      const code = await read(file);
      const literals = [...code.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)]
        .map((match) => match[1] ?? match[2]);
      expect(literals, `${file} sets no className, so the design system is not applied there`).not.toEqual([]);
      for (const literal of literals) {
        // A wrapped literal puts a real newline in the DOM's class attribute. The R30 pin cannot see it - the
        // newline lands identically in all five account states, so sameness and non-emptiness both hold - and
        // no other criterion covered it. RD15 survived the whole suite for exactly this long.
        expect(literal, `${file} wraps a className across lines, putting a newline in the class attribute`)
          .not.toMatch(/[\n\r]/);
      }
    }
  });

  it('forbids a hardcoded inline style in any primitive body (phase 11, F6)', async () => {
    // Symmetric to the newline check, and not covered by the prop-type scan: a primitive could write
    // `style={{ color: 'red' }}` without ACCEPTING a style prop, and every type assertion above would pass.
    // The R30 pin would see it only on the five identity-failure screens.
    for (const file of PRIMITIVE_FILES) {
      const code = withoutComments(await read(file));
      expect(code, `${file} hardcodes an inline style, which is styling outside the token system`)
        .not.toMatch(/\bstyle\s*=\s*\{/);
    }
  });

  it('CONTROL: a planted className prop is caught, in the type and not merely in the body', () => {
    const planted = [
      "import { forwardRef, type ReactNode } from 'react';",
      'export const Loose = forwardRef<HTMLDivElement, { children: ReactNode; className?: string }>(',
      '  function Loose({ children, className }, ref) {',
      '    return <div ref={ref} className={className}>{children}</div>;',
      '  },',
      ');',
    ].join('\n');
    expect(propsType(planted)).toMatch(/className/);
  });

  it('names the case that actually enforces this, so the citation cannot rot (phase 7 F5)', async () => {
    const gate = await read('api/lintRejectsHandWrittenBackendFetch.test.ts');
    // That case runs a real `pnpm run build` over a copy of src/ and asserts today's sources compile. It is
    // what fails when a screen passes `className` to a primitive - measured in phase 7 as RD16, which breaks
    // tsc in two places. This file's scans are the readable statement of the rule; that case is the gate.
    expect(gate, 'the end-to-end build case was renamed or removed, so AC4 has no gate behind its scans')
      .toContain('stops build at lint, so tsc and Vite never run on a violation');
    expect(gate, 'the build case no longer asserts that today\'s sources build cleanly')
      .toContain('const clean = await build();');
  });
});

// ==========================================================================================================
// AC1 — each primitive carries the design system it exists to apply (phase 11, F1 and F4)
// ==========================================================================================================

/**
 * WHAT THE SUITE DID NOT MEASURE UNTIL PHASE 11 ASKED. Every case before this one checked tags, attributes,
 * refs, the token block and the emitted CSS - and not one of them checked that a primitive carries the
 * utilities it exists to carry. Kimi's F1: remove `bg-accent` from `ActionButton` and the sign-in screen
 * still renders a button, AC9 still finds the token, AC14 still finds other utilities in the build, and the
 * R30 pin only asks that class attributes be identical across account states, never WHICH classes.
 *
 * The required set per primitive is deliberately NOT the exact class string. Spacing and radius are phase 5's
 * to choose and a later task's to change; what this task owes is that the COLOUR TOKENS, the TYPE STEPS and
 * the FOCUS INDICATOR are applied where they belong. Pinning the whole literal would turn every padding
 * adjustment into a test edit, which is how a pin gets deleted rather than updated.
 */
const REQUIRED_UTILITIES: Record<(typeof PRIMITIVES)[number], readonly string[]> = {
  Surface: ['min-h-dvh', 'bg-surface', 'text-text'],
  // TASK 66. The one primitive whose colours are NOT tokens, deliberately: a QR has to be dark-on-light to
  // scan, so `bg-white text-black` is pinned against the theme rather than following it. The first draft
  // paired `bg-white` with `fill="currentColor"` and would have drawn LIGHT modules on white under the dark
  // theme - a code that renders perfectly and scans nowhere, which no colour-token rule would have caught.
  QrSymbol: ['bg-white', 'text-black', 'mx-auto'],
  /*
   * TASK 68. BOTH OF THESE ARE CORRECTNESS CLAIMS, NOT STYLE ONES, which is why this row is modelled on
   * `QrSymbol`'s above rather than on a field's - copying `['text-step-0', 'text-text', 'bg-surface']`
   * would have measured nothing about what this primitive is for.
   *
   * `font-mono`: a recovery code is base64url (`MfaService` encodes 32 `SecureRandom` bytes with
   * `getUrlEncoder().withoutPadding()`), so it can contain `l`, `I`, `1`, `0` and `O`. In a proportional
   * face those are indistinguishable. The whole point of showing a code is that the visitor writes it
   * down, and a mis-transcribed character locks them out of their own account months later with no way to
   * tell which one was wrong - and no way to ask for the code again.
   *
   * `break-all`: each code is 43 characters with NO SPACES, and normal word-breaking does not break an
   * unbroken token. Without this the list overflows a phone viewport horizontally, which L11's reflow
   * expectations forbid and which no desktop layout would ever reveal.
   */
  RecoveryCodeList: ['font-mono', 'break-all', 'text-step-0', 'text-text'],
  /*
   * TASK 70. MODELLED ON `QrSymbol`'s ROW AND `RecoveryCodeList`'s, NOT ON A FIELD'S, because both of these
   * are correctness claims rather than style ones.
   *
   * `h-6`/`w-6`: a checkbox's default rendering is about thirteen pixels square. WCAG 2.2's Target Size
   * (Minimum) asks for twenty-four, and this control is the one thing standing between a visitor and the
   * only screen in the product that shows a secret once - a mis-aimed tap there is a visitor who never
   * acknowledged and never saved.
   *
   * `shrink-0`: in a flex row a long label squeezes the box, and the squeeze is invisible until the label
   * is translated into a longer language.
   */
  Checkbox: ['h-6', 'w-6', 'shrink-0'],
  // TASK 104. The radio is `Checkbox`'s twenty-four-pixel target for the same reason. The group owes the type step
  // and colour its legend is read in.
  ChoiceOption: ['h-6', 'w-6', 'shrink-0'],
  ChoiceGroup: ['text-step-0', 'text-text'],
  Screen: ['mx-auto', 'max-w-prose'],
  // TASK 42. The banner owns no colour token and no type step - it holds a control that carries its own -
  // so what it owes is the one visual claim its own header makes: the chrome and the screen below it share
  // ONE content column. These two utilities are that claim, and `Screen`'s row above is the other half of
  // it. An empty row here would have been the easy answer and would have measured nothing.
  Banner: ['mx-auto', 'max-w-prose'],
  Heading: ['text-step-1', 'text-text'],
  Text: ['text-step-0', 'text-text'],
  ActionButton: ['bg-accent', 'text-text-inverse', 'text-step-0'],
  TextLink: ['text-accent', 'underline'],
  StatusRegion: ['text-step--1', 'text-muted'],
  FocusHolder: [],
  // TASK 43's four. The fields own a type step, the body text colour and the surface they sit on - an
  // `<input>` with no background inherits the browser's, which is white in a dark theme. `SubmitButton`
  // owes what `ActionButton` owes, because it IS that button with `type="submit"`: if the two rows ever
  // disagree, two controls that look alike have stopped being alike. `Form` carries layout only, and an
  // empty row says so rather than inventing a token for it to own.
  EmailField: ['text-step-0', 'text-text', 'bg-surface'],
  PasswordField: ['text-step-0', 'text-text', 'bg-surface'],
  TextField: ['text-step-0', 'text-text', 'bg-surface'],
  // TASK 75. `font-mono` is a token this primitive OWES, not a style: see its header.
  KeyText: ['text-step-0', 'text-text', 'font-mono'],
  // TASK 77. The list and the record carry the body step and colour; a label is muted so the VALUE reads first.
  // `Timestamp` owns no colour or step: it is inline inside a `FieldListItem`'s value and inherits them.
  EntryList: ['text-step-0', 'text-text'],
  // TASK 105. The list's type step and colour, and the decimal markers that make the order visible as well as spoken.
  StepList: ['text-step-0', 'text-text', 'list-decimal'],
  FieldList: ['text-step-0', 'text-text'],
  FieldListItem: ['text-muted', 'text-text'],
  Timestamp: [],
  TotpCodeField: ['text-step-0', 'text-text', 'bg-surface'],
  SubmitButton: ['bg-accent', 'text-text-inverse', 'text-step-0'],
  Form: [],
};

/**
 * The six a keyboard user has to see a ring on: the two controls, the link, the focus holder, and - added by
 * task 43 - the two text fields.
 *
 * AN INSTRUMENT THE FREEZE DID NOT NAME. D11 listed eleven rows to grow and this was not among them; it was
 * found by asking what an `<input>` owes that a `<div>` does not. A field is focusable by default, so it is
 * exactly the kind of element whose ring is easy to leave to the browser's - and the browser's is what
 * `focus-visible:outline-*` replaces. Three of the six rows here are task 43's.
 *
 * **TASK 70 ADDS `Checkbox`, AND THIS LIST IS THE SITE NOTHING MADE IT JOIN.** Every other pin a new
 * primitive trips is a COUNT or a SET EQUALITY, so the suite goes red the moment the primitive lands.
 * This one is a hardcoded list with no pin against `PRIMITIVES`, so a focusable control could be added to
 * the layer with no focus ring and nothing would say so - which is the `I3`/`F3` defect recorded two cases
 * below, in a list that reads as though it covered every focusable primitive. T70 found it by mutating its
 * own primitive's utilities and watching which case objected.
 *
 * It is NOT pinned against `PRIMITIVES` even so, because most primitives are not focusable and a derived
 * list would have to carry an exception table larger than this list. The guard is the case below it.
 */
const FOCUSABLE = ['ActionButton', 'Checkbox', 'ChoiceOption', 'EmailField', 'FocusHolder', 'PasswordField', 'TextField', 'TotpCodeField',
  'SubmitButton', 'TextLink'] as const;

/**
 * **THE GUARD THAT MAKES THE HARDCODED LIST ABOVE SAFE**, added by T70 after finding that nothing made its
 * own primitive join it. Any primitive whose source renders a `<button>`, an `<a>`, an `<input>` or a
 * `tabIndex` is focusable, and must be in `FOCUSABLE`. Derived from the files, so a NINTH focusable
 * primitive cannot be added without either joining the list or appearing here as a failure.
 */
const FOCUSABLE_TAGS = /<(button|a|input)[\s>]|<Link\s|tabIndex=/;

/**
 * The one primitive that is focusable and owes NO ring, with the reason - because the derivation above
 * cannot tell it from `FocusHolder`, which has the same `tabIndex={-1}` and does owe one.
 *
 * `Heading` is focused PROGRAMMATICALLY on every route change and on every MFA step, so a visible ring
 * would draw a box around the heading of every screen the visitor ever reaches - including with a mouse.
 * `FocusHolder`'s contract is the opposite: focusable-but-not-tabbable so a keyboard user can be PUT
 * somewhere deliberately, and then they must be able to see where they are.
 */
const RING_EXEMPT: Readonly<Record<string, string>> = {
  Heading: 'focused on every route change, so a ring would box the heading of every screen, mouse or not',
};

/**
 * A catalogue sentence as it would appear if a primitive SPELLED it: between quotes, or as JSX text. Never as
 * part of a longer identifier - see the control beside the case that uses this.
 */
function spelledOut(sentence: string): RegExp {
  const escaped = sentence.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![A-Za-z0-9_$])${escaped}(?![A-Za-z0-9_$])`);
}

function classesOf(code: string): string[] {
  return [...withoutComments(code).matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)]
    .flatMap((match) => (match[1] ?? match[2] ?? '').split(/\s+/))
    .filter(Boolean);
}

describe('T173 AC1: every primitive applies the tokens it exists to apply', () => {
  it.each(PRIMITIVES)('gives %s the colour and type utilities it owns', async (name) => {
    const classes = classesOf(await read(`app/ui/${name}.tsx`));
    for (const utility of REQUIRED_UTILITIES[name]) {
      expect(classes, `${name} no longer applies ${utility}, so the design system is not reaching it`)
        .toContain(utility);
    }
  });

  it('keeps the two buttons wearing ONE appearance, which is a pair claim and not two rows (task 43)', async () => {
    // `SubmitButton.tsx`'s header says both files are "pinned to the same token list by the design-system
    // suite, which is the pair pin task 42 learned to ask for: two literals that happen to agree are not the
    // same claim as two that must". THAT WAS FALSE WHEN IT WAS WRITTEN (phase 7, F3; phase 8, I8): the table
    // above holds two INDEPENDENT rows that happen to match, which is `Banner`'s `max-w-prose` coincidence
    // exactly. This case is what makes the sentence true. Change `ActionButton`'s accent alone and it fails.
    expect(REQUIRED_UTILITIES.SubmitButton, 'the two buttons no longer owe the same tokens')
      .toEqual(REQUIRED_UTILITIES.ActionButton);
    const action = classesOf(await read('app/ui/ActionButton.tsx'));
    const submit = classesOf(await read('app/ui/SubmitButton.tsx'));
    // And the FILES agree, not only the table: a row both files satisfy is still two literals until the
    // literals are compared. Only the shared appearance is compared - layout is each file's own, and
    // `ActionButton` has no form to sit in.
    for (const utility of ['bg-accent', 'text-text-inverse', 'text-step-0', 'rounded-md', 'px-4', 'py-2',
      'font-medium', 'focus-visible:outline-2', 'focus-visible:outline-focus']) {
      expect(action, `ActionButton lost ${utility}`).toContain(utility);
      expect(submit, `SubmitButton and ActionButton disagree about ${utility}`).toContain(utility);
    }
  });

  it.each(FOCUSABLE)('gives %s a visible focus ring (L11, WCAG 2.4.7)', async (name) => {
    const classes = classesOf(await read(`app/ui/${name}.tsx`));
    // Without these a keyboard user has no indicator on the application's only control and only link - and
    // `--color-focus` is the one token whose contrast threshold exists for exactly this (§6d, 1.4.11).
    expect(classes, `${name} has no focus ring width`).toContain('focus-visible:outline-2');
    expect(classes, `${name} has no focus ring colour, so the ring is the browser default`)
      .toContain('focus-visible:outline-focus');
  });

  it('names every focusable primitive in the list that pins their rings (T70)', async () => {
    const focusable: string[] = [];
    for (const name of PRIMITIVES) {
      if (RING_EXEMPT[name] !== undefined) continue;
      if (FOCUSABLE_TAGS.test(withoutComments(await read(`app/ui/${name}.tsx`)))) focusable.push(name);
    }
    // The exemption table is exact in both directions: a row for a primitive that is no longer focusable
    // would excuse nothing while reading as though it excused something (the element-count table's lesson).
    for (const [name, why] of Object.entries(RING_EXEMPT)) {
      expect(PRIMITIVES, `${name} is exempted from the ring pin but is not a primitive`).toContain(name);
      expect(FOCUSABLE_TAGS.test(withoutComments(await read(`app/ui/${name}.tsx`))),
        `${name} is exempted from the ring pin but renders nothing focusable, so the row excuses nothing`)
        .toBe(true);
      expect(why.length, `${name} is exempted with no reason recorded`).toBeGreaterThan(30);
    }
    expect(focusable.length, 'nothing matched, so the derivation measures nothing').toBeGreaterThan(5);
    expect(focusable.sort(), 'a primitive renders a focusable element and is not in FOCUSABLE, so nothing '
      + 'asserts it has a visible focus ring').toEqual([...FOCUSABLE].sort());
  });

  it('CONTROL: the utility check is not vacuous — a missing class is caught, a present one is seen', () => {
    const stripped = 'export const X = () => <button className="self-start px-4 py-2">x</button>;';
    expect(classesOf(stripped), 'the accent was removed and the check did not notice')
      .not.toContain('bg-accent');
    expect(classesOf(stripped)).toEqual(['self-start', 'px-4', 'py-2']);
    expect(classesOf('<div className={`a ${x} b`}>'), 'a template literal hides its static utilities')
      .toContain('a');
  });
});

// ==========================================================================================================
// AC5 — the rendered structure each primitive is responsible for (L11)
// ==========================================================================================================

describe('T173 AC5: one landmark, one level-one heading, and announced regions', () => {
  it('renders the signed-out screen as one main holding one h1, a paragraph and a router link', async () => {
    const container = await mount(<SignedOutScreen />);
    expect(container.querySelectorAll('main')).toHaveLength(1);
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(container.querySelectorAll('p')).toHaveLength(1);
    const link = container.querySelector('a');
    expect(link?.getAttribute('href')).toBe('/sign-in');
    expect(container.querySelector('button'), 'the way back is a button, not a link').toBeNull();
  });

  it('renders the sign-in screen with a described, idle, non-busy control and one live region', async () => {
    const container = await mount(<SignInScreen />);
    expect(container.querySelectorAll('main')).toHaveLength(1);
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(container.querySelector('p')?.getAttribute('id')).toBe('sign-in-explanation');

    const button = container.querySelector('button');
    expect(button?.getAttribute('type'), 'a button with no type submits, and a later form would navigate')
      .toBe('button');
    expect(button?.getAttribute('aria-describedby')).toBe('sign-in-explanation');
    expect(button?.getAttribute('aria-disabled')).toBe('false');
    expect(button?.getAttribute('aria-busy')).toBe('false');
    // `aria-disabled`, never `disabled`: a focused element that becomes disabled drops the keyboard user to
    // <body>, and this is the only control on the screen. `aria-disabled` CONTAINS the substring, so the
    // lookahead is what keeps the correct code from tripping the scan (challenge F18).
    expect(button?.hasAttribute('disabled'), 'the control uses disabled rather than aria-disabled').toBe(false);

    const region = container.querySelector('[role="status"]');
    expect(container.querySelectorAll('[role="status"]')).toHaveLength(1);
    expect(region?.getAttribute('aria-live')).toBe('polite');
    expect(region?.textContent, 'the region carries text before anything has happened').toBe('');
  });

  it('renders the callback screen as one main, one h1 and one announced region', async () => {
    globalThis.sessionStorage.setItem(AUTHORIZE_STORAGE_KEYS.state, STATE);
    globalThis.sessionStorage.setItem(AUTHORIZE_STORAGE_KEYS.nonce, 'a-nonce');
    globalThis.sessionStorage.setItem(AUTHORIZE_STORAGE_KEYS.codeVerifier, 'a-verifier');
    const container = await mount(<CallbackScreen />, `/callback?state=${STATE}&code=a-code`);

    expect(container.querySelectorAll('main')).toHaveLength(1);
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    const region = container.querySelector('[role="status"]');
    expect(region, 'the transient screen has no live region, so nothing it says is announced').not.toBeNull();
    expect(region?.getAttribute('aria-live')).toBe('polite');
  });

  it('gives the notice a programmatically focusable holder and an always-present region (L11)', async () => {
    const notice = createRateLimitNotice();
    const container = await mount(<RateLimitNotice notice={notice} />);

    const holder = container.querySelector('[tabindex]');
    expect(holder?.getAttribute('tabindex'), 'the focus holder is tabbable, or is not there at all').toBe('-1');
    const region = container.querySelector('[role="status"]');
    expect(region, 'the live region is conditional, so a screen reader announces nothing when text arrives')
      .not.toBeNull();
    expect(region?.getAttribute('aria-live')).toBe('polite');
    expect(region?.textContent).toBe('');
    expect(container.querySelector('button'), 'a dismiss button before anything was shown').toBeNull();
  });
});

// ==========================================================================================================
// AC6 — the focus dance the primitives have to keep working (challenge F9)
// ==========================================================================================================

/**
 * THIS SECTION DELIBERATELY DOES NOT RE-RENDER THE 429 FLOW. `RateLimitNoticeState` exposes only `isShown`,
 * `subscribe` and `dismiss`, so showing the notice means driving a real rate-limited response through
 * `createAuthApi` - which `rateLimitedResponseShowsGenericCopyWithoutReplay.test.tsx` already does, and which
 * already asserts `document.activeElement` is the holder and is not `<body>`. Copying that harness here would
 * produce a second case measuring the same thing with more machinery; phase 7's F5 recorded the rule - an
 * existing passing instrument is stronger evidence than a criterion I write to replace it.
 *
 * So this section measures the MECHANISM that case depends on and nothing else does: every primitive forwards
 * its ref to the real element. That is precisely what RD08 and RD09 break, and until now both died only
 * outside this task's files.
 */
describe('T173 AC6: every primitive forwards its ref to the element it renders', () => {
  it('hands back the real DOM node for all sixteen', async () => {
    const refs = Object.fromEntries(PRIMITIVES.map((name) => [name, createRef<HTMLElement>()])) as
      Record<(typeof PRIMITIVES)[number], React.RefObject<HTMLElement | null>>;

    await mount(
      <>
        <Surface ref={refs.Surface as React.Ref<HTMLDivElement>}>surface</Surface>
        <Screen ref={refs.Screen}>screen</Screen>
        <Heading ref={refs.Heading as React.Ref<HTMLHeadingElement>}>heading</Heading>
        <Text ref={refs.Text as React.Ref<HTMLParagraphElement>}>text</Text>
        <KeyText ref={refs.KeyText as React.Ref<HTMLParagraphElement>}>key</KeyText>
        <EntryList ref={refs.EntryList as React.Ref<HTMLUListElement>} label="entries">entry</EntryList>
        <FieldList ref={refs.FieldList as React.Ref<HTMLDListElement>}>
          <FieldListItem ref={refs.FieldListItem} label="label">value</FieldListItem>
        </FieldList>
        <Timestamp ref={refs.Timestamp as React.Ref<HTMLTimeElement>} value="2026-12-12T10:56:31Z" locale="en" />
        <ActionButton ref={refs.ActionButton as React.Ref<HTMLButtonElement>}>button</ActionButton>
        <TextLink ref={refs.TextLink as React.Ref<HTMLAnchorElement>} to="/sign-in">link</TextLink>
        <StatusRegion ref={refs.StatusRegion as React.Ref<HTMLDivElement>}>status</StatusRegion>
        {/* TASK 105. Two steps, one current, so the ref claim is about the `<ol>` the items hang from. */}
        <StepList ref={refs.StepList as React.Ref<HTMLOListElement>} label="steps" current={0}>
          <>one</>
          <>two</>
        </StepList>
        <FocusHolder ref={refs.FocusHolder as React.Ref<HTMLDivElement>}>holder</FocusHolder>
        <Banner ref={refs.Banner as React.Ref<HTMLElement>}>banner</Banner>
        <Form ref={refs.Form as React.Ref<HTMLFormElement>} onSubmit={() => undefined}>
          <EmailField
            ref={refs.EmailField as React.Ref<HTMLInputElement>}
            label="email"
            value=""
            onChange={() => undefined}
          />
          <PasswordField
            ref={refs.PasswordField as React.Ref<HTMLInputElement>}
            label="password"
            value=""
            onChange={() => undefined}
          />
          <TextField
            ref={refs.TextField as React.Ref<HTMLInputElement>}
            label="text"
            value=""
            onChange={() => undefined}
          />
          {/* TASK 67. Inside the same `<Form>` as its siblings, because that is where a field lives and
              because the ref claim is about the `<input>`, not about the wrapper. */}
          <TotpCodeField
            ref={refs.TotpCodeField as React.Ref<HTMLInputElement>}
            label="code"
            value=""
            onChange={() => undefined}
          />
          <SubmitButton ref={refs.SubmitButton as React.Ref<HTMLButtonElement>}>submit</SubmitButton>
        </Form>
        {/* TASK 70. OUTSIDE THE `<Form>`, unlike the three fields above it, because this control belongs to
            no form: the screen that renders it has no submit after confirmation at all, and the ref claim
            is about the `<input>` the label wraps. `checked` is required rather than optional, so there is
            no uncontrolled shape to test here. */}
        <Checkbox
          ref={refs.Checkbox as React.Ref<HTMLInputElement>}
          label="saved"
          checked={false}
          onChange={() => undefined}
        />
        {/* TASK 104. A group of ONE option is enough for the ref claim: the group forwards to its fieldset and the
            option to its radio. */}
        <ChoiceGroup ref={refs.ChoiceGroup as React.Ref<HTMLFieldSetElement>} legend="chain">
          <ChoiceOption
            ref={refs.ChoiceOption as React.Ref<HTMLInputElement>}
            label="one"
            name="choice"
            value="one"
            checked={false}
            onChange={() => undefined}
          />
        </ChoiceGroup>
        {/* TASK 66. A real 1-byte matrix, because QrSymbol takes computed geometry rather than children -
            the first primitive whose prop is neither copy nor a callback. */}
        <QrSymbol ref={refs.QrSymbol as React.Ref<SVGSVGElement>} matrix={encodeQr('x')} label="qr" />
        {/* TASK 68. TWO codes, not one: a single-item list cannot tell a `.map()` from a hard-coded `<li>`,
            and the ref claim is about the `<ul>` the items hang from. */}
        <RecoveryCodeList
          ref={refs.RecoveryCodeList as React.Ref<HTMLUListElement>}
          codes={['code-one', 'code-two']}
          label="codes"
        />
        <Form onSubmit={() => undefined}>
          <SubmitButton>submit</SubmitButton>
        </Form>
      </>,
    );

    const expected: Record<(typeof PRIMITIVES)[number], string> = {
      ActionButton: 'BUTTON',
      // TASK 66. Lowercase because SVG elements keep their case in `nodeName`, unlike every HTML tag above.
      QrSymbol: 'svg',
      // TASK 68. The `<ul>` itself, not an `<li>`: the list is the thing a caller would want to focus or
      // measure, and the items have no identity outside it.
      RecoveryCodeList: 'UL',
      // TASK 70. The `<input>`, not the `<label>` that wraps it: the three text fields forward to their
      // control for the reason a caller wants a field at all, and a caller who could only reach the label
      // could not focus, check or read the box.
      Checkbox: 'INPUT',
      // TASK 104. `ChoiceGroup` forwards to the `<fieldset>` - the element its refusal is marked on -
      // and `ChoiceOption` to its radio, for `Checkbox`'s reason.
      ChoiceGroup: 'FIELDSET',
      ChoiceOption: 'INPUT',
      // TASK 42. `HEADER` is the whole point of the ninth primitive: a `<div>` would have been one fewer
      // file and no landmark at all.
      Banner: 'HEADER',
      FocusHolder: 'DIV',
      Heading: 'H1',
      Screen: 'MAIN',
      StatusRegion: 'DIV',
      Surface: 'DIV',
      Text: 'P',
      KeyText: 'P',
      // TASK 77. `FieldListItem` forwards to its VALUE, the `<dd>`.
      EntryList: 'UL',
      // TASK 105. The `<ol>` itself, as `EntryList` forwards its `<ul>`.
      StepList: 'OL',
      FieldList: 'DL',
      FieldListItem: 'DD',
      Timestamp: 'TIME',
      TextLink: 'A',
      // TASK 43. The two fields forward to the CONTROL, never to the `<label>` and never to a wrapper -
      // which is the only answer that lets a caller focus a field, and is why they render a fragment
      // instead of a `<div>` around the pair. `Form` forwards to the `<form>` itself.
      EmailField: 'INPUT',
      Form: 'FORM',
      PasswordField: 'INPUT',
      TextField: 'INPUT',
      TotpCodeField: 'INPUT',
      SubmitButton: 'BUTTON',
    };
    for (const name of PRIMITIVES) {
      // A primitive that drops `forwardRef` leaves this null, `?.focus()` becomes a no-op, and a keyboard
      // user is dropped to <body> with no test failing unless one asserts activeElement (L11). RD08 and RD09.
      expect(refs[name].current, `${name} did not forward its ref, so a caller holds null`).not.toBeNull();
      expect(refs[name].current?.tagName, `${name} forwarded a ref to the wrong element`).toBe(expected[name]);
    }
  });

  it('names the case that measures the control\'s busy state, so the citation cannot rot (F7)', async () => {
    // F7 asked this suite to click the button and assert `aria-disabled`/`aria-busy` flip to "true".
    // Declined for the reason phase 7's F5 recorded: `signInStartsAuthorizationCodeFlowWithPkce…` already
    // asserts both, on both edges, including the return to "false" after a failure. A second copy here
    // would measure the same claim through a click that also reaches PKCE and `location.assign`, and would
    // be a worse instrument for being noisier. What this task owes is that the citation cannot rot.
    const owner = await read('auth/signInStartsAuthorizationCodeFlowWithPkceAndRendersNoPasswordField.test.tsx');
    expect(owner, 'the case that measures the busy state was renamed or removed')
      .toContain("expect(button(container).getAttribute('aria-disabled')).toBe('true');");
    expect(owner, 'that case no longer asserts the busy flag alongside the disabled one')
      .toContain("expect(button(container).getAttribute('aria-busy')).toBe('true');");
  });

  it('names the case that measures the focus move itself, so the citation cannot rot', async () => {
    const owner = await read('api/rateLimitedResponseShowsGenericCopyWithoutReplay.test.tsx');
    expect(owner, 'the focus case was renamed, so AC6 has no behavioural instrument behind it')
      .toContain('keeps keyboard focus on the notice when the dismiss button is activated');
    expect(owner, 'that case no longer asserts focus stayed off <body>')
      .toContain('expect(document.activeElement).not.toBe(document.body);');
  });
});

// ==========================================================================================================
// AC7 / AC8 — the copy is unchanged, and still comes from the catalogue (challenge F17)
// ==========================================================================================================

describe('T173 AC7/AC8: the design system changed no words', () => {
  it('renders the signed-out screen\'s three catalogue strings, as literal English', async () => {
    const container = await mount(<SignedOutScreen />);
    const text = container.textContent ?? '';
    for (const value of [en.signedOut.heading, en.signedOut.explanation, en.signedOut.action]) {
      expect(text).toContain(value);
    }
    // ALSO as literals, because `t()` returns the KEY when an entry is missing: a catalogue emptied by a bad
    // merge would satisfy the loop above against its own emptiness.
    expect(text).toContain('Signed out');
    expect(text).toContain('Sign in again whenever you are ready.');
    expect(text, 'a key leaked into the DOM, so the catalogue lookup failed').not.toMatch(/signedOut\./);
  });

  it('renders the sign-in screen\'s copy, as literal English', async () => {
    const text = (await mount(<SignInScreen />)).textContent ?? '';
    expect(text).toContain(en.signIn.heading);
    expect(text).toContain(en.signIn.explanation);
    expect(text).toContain(en.signIn.action);
    expect(text).toContain('Continue to the secure sign-in page to enter your details.');
    expect(text, 'a key leaked into the DOM').not.toMatch(/signIn\./);
  });

  it('renders the callback screen\'s copy, as literal English (phase 11, F5)', async () => {
    globalThis.sessionStorage.setItem(AUTHORIZE_STORAGE_KEYS.state, STATE);
    globalThis.sessionStorage.setItem(AUTHORIZE_STORAGE_KEYS.nonce, 'a-nonce');
    globalThis.sessionStorage.setItem(AUTHORIZE_STORAGE_KEYS.codeVerifier, 'a-verifier');
    const text = (await mount(<CallbackScreen />, `/callback?state=${STATE}&code=a-code`)).textContent ?? '';

    expect(text).toContain(en.callback.heading);
    expect(text).toContain(en.callback.working);
    expect(text).toContain('Finishing sign-in');
    expect(text, 'a key leaked into the DOM, so the catalogue lookup failed').not.toMatch(/callback\./);
    // It says what is happening and never that sign-in has succeeded: the flow is not finished until the
    // exchange, which this file stubs to a promise that never settles.
    expect(text.toLowerCase(), 'the transient screen claims success it cannot know').not.toContain('success');
  });

  it('keeps the catalogue\'s key set exactly as it was (AC11)', () => {
    const paths: string[] = [];
    for (const [group, entries] of Object.entries(en)) {
      for (const key of Object.keys(entries as Record<string, string>)) paths.push(`${group}.${key}`);
    }
    expect(paths.sort()).toEqual([
      'callback.heading',
      'callback.working',
      'rateLimit.dismiss',
      'rateLimit.message',
      'signIn.action',
      'signIn.discarded',
      'signIn.explanation',
      'signIn.failed',
      'signIn.heading',
      // 2026-12-24: the two links between sign-in and registration (owner: no sign-up link existed).
      'signIn.registerLink',
      // 2026-12-24: the banner's place links (owner: none of these screens was linked from anywhere).
      'shell.home',
      'shell.notifications',
      'shell.account',
      'shell.mfa',
      'shell.apiKeys',
      'shell.sessions',
      'sessions.heading',
      'sessions.explanation',
      'sessions.action',
      'sessions.working',
      'sessions.failed',
      // 2026-12-24 (owner): merchant access on request, its banner link, ADMIN's list, and the lookup's new label.
      'shell.merchantAccess',
      'merchantAccess.heading',
      'merchantAccess.held',
      'merchantAccess.intro',
      'merchantAccess.requirement',
      'merchantAccess.action',
      'merchantAccess.sending',
      'merchantAccess.pending',
      'merchantAccess.approved',
      'merchantAccess.declined',
      'merchantAccess.alreadyMerchant',
      'merchantAccess.failed',
      'merchantAccess.loadFailed',
      'merchantRequests.heading',
      'merchantRequests.link',
      'merchantRequests.intro',
      'merchantRequests.listLabel',
      'merchantRequests.loading',
      'merchantRequests.empty',
      'merchantRequests.loadFailed',
      'merchantRequests.entry',
      'merchantRequests.approveAction',
      'merchantRequests.declineAction',
      'merchantRequests.working',
      'merchantRequests.approved',
      'merchantRequests.declined',
      'merchantRequests.needsTwoStep',
      'merchantRequests.gone',
      'merchantRequests.failed',
      'admin.lookupLabel',
      // 2026-12-26 (owner): the hold queue.
      'heldPayments.heading',
      'heldPayments.link',
      'heldPayments.intro',
      'heldPayments.introReadOnly',
      'heldPayments.listLabel',
      'heldPayments.loading',
      'heldPayments.empty',
      'heldPayments.loadFailed',
      'heldPayments.screeningEntry',
      'heldPayments.reorgEntry',
      'heldPayments.reason',
      'heldPayments.rescreenAction',
      'heldPayments.reverifyAction',
      'heldPayments.closeAction',
      'heldPayments.reasonLabel',
      'heldPayments.closeSubmit',
      'heldPayments.closeCancel',
      'heldPayments.working',
      'heldPayments.released',
      'heldPayments.closed',
      'heldPayments.stillHeld',
      'heldPayments.becauseScreening',
      'heldPayments.becauseNotFound',
      'heldPayments.becauseFactsHeld',
      'heldPayments.becauseNotFinal',
      'heldPayments.becauseFactsDiffer',
      'heldPayments.becauseUnknownToken',
      'heldPayments.gone',
      'heldPayments.wrongAction',
      'heldPayments.unavailable',
      'heldPayments.failed',
      'heldPayments.needsReason',
      'register.signInLink',
      'signIn.sessionEnded',
      'signIn.starting',
      'signedOut.action',
      'signedOut.explanation',
      'signedOut.heading',
      // TASK 174's two, and they are the first entries this pin has ever ADMITTED. Its claim is that T173
      // changed no words, and that claim is unharmed: a later task adding its own screen's copy is not the
      // design system rewriting anyone's. What the pin still forbids is the thing it was built for - a
      // primitive, or a restyling, quietly editing or dropping a string. Sorted, so 'home.*' lands here
      // rather than in route order.
      'home.explanation',
      'home.heading',
      // TASK 43's six, on the same terms as task 174's two and task 42's one: a screen's own words, not a
      // primitive's. The pin's claim - that T173 changed no words - is untouched.
      'register.emailLabel',
      'register.heading',
      'register.passwordLabel',
      'register.submit',
      'register.submitting',
      'register.success',
      // TASK 45's one, and the first TEMPLATE this pin has admitted - its value holds `{{min}}` and
      // `{{max}}` rather than a finished sentence, because R1's bound lives in `passwordLength.ts` and a
      // literal here would be a second copy of it. The pin is unharmed either way: it counts KEYS, and
      // what it forbids is a primitive or a restyling quietly editing or dropping a string.
      //
      // PHASE 3's F9 SAID THIS FILE NEEDED NO CHANGE and the freeze accepted that. It was wrong, and the
      // test said so within a minute: F9 reasoned about element counts and prop types and neither it nor
      // the freeze remembered the key-set pin lived here too. Recorded as a deviation rather than quietly
      // fixed, because the next task that adds a word will meet the same surprise.
      'register.passwordGuidance',
      // TASK 42's one, admitted for the same reason and on the same terms: it is the authenticated chrome's
      // own word, not a primitive's. `Banner` carries no copy - the case below this one is what says so.
      'shell.signOut',
      // TASK 47's one, AND THE WARNING ABOVE CAME TRUE EXACTLY AS WRITTEN. The paragraph on F9 says "the next
      // task that adds a word will meet the same surprise", and it did: task 47's phase 3 listed this file
      // under its files-to-touch for `RENDER_SITES` 8 -> 9 and said nothing about the key-set pin living in
      // the same file, which is the identical blind spot one task later. Left standing as a second data point
      // rather than reworded: a warning that has now been earned twice is worth more than a tidy one.
      //
      // `register.success` STAYS IN THE LIST ABOVE AND MOVED SCREENS. It is rendered by `RegisterSentScreen`
      // now rather than by the form, which this pin cannot see and does not claim to - it counts keys and
      // forbids a primitive or a restyling quietly editing or dropping a string. Both halves of that claim
      // are untouched by the move, and the spelled-out pin further down still holds its exact words.
      'registerSent.heading',
      // TASK 48 - the verification screen. BOTH KEYS ARRIVED BEFORE THE SCREEN DID, and this pin is what
      // noticed: the implementation plan predicted the catalogue step would leave the suite at 2016/2016,
      // because it reasoned about the OTHER instrument - the one that checks every key is rendered. This one
      // is set equality against the catalogue itself, so it fires the moment a key exists, rendered or not.
      // The prediction was wrong and the pin was right; recorded because a plan corrected by measurement is
      // worth more than a plan that happened to be right.
      'verify.heading',
      'verify.success',
      // TASK 49 - R4's uniform failure. THIS PIN CAUGHT THE SAME MISTAKE TWICE, ONE TASK APART. The comment
      // above records task 48's plan predicting the catalogue step would stay green; task 49's FROZEN brief
      // then listed this whole file under "Files NOT to Modify", on a measurement that was right about the
      // render-site pins - `RENDER_SITES` is a list of files and `VerifyScreen.tsx` was already on it - and
      // blind to this one, sitting in the same file. Knowing a file holds four pins is not knowing which one
      // your change trips (D-T49-3).
      //
      // These two keys are FLAT because phase 3 designed them nested, as `verify.failure.message` and
      // `verify.failure.action`, and phase 5's probe measured that shape CRASHING the copy scan below with
      // `sentence.replace is not a function`: it flattens the catalogue one level and assumes strings, so a
      // `failure` object would have been the first second-level group in the file. The nesting was cosmetic
      // and the instrument was not, so the keys changed shape rather than the scan (D-T49-4).
      'verify.failureAction',
      'verify.failureMessage',
      // TASK 50's seven (R5). This pin is the reason the task touched this file at all: it is a SET EQUALITY
      // against the catalogue, so any new key fires it and the suite cannot be green otherwise. Task 49
      // recorded the same thing as D-T49-3 after its own freeze had named this file untouchable, having
      // measured only the render-site pins and been blind to this one in the same file.
      'resend.acknowledgedHeading',
      'resend.acknowledgedText',
      'resend.emailLabel',
      'resend.heading',
      'resend.submit',
      'resend.submitting',
      'resend.unsent',
      // TASK 52's seven (R14), and the FIRST task to arrive here knowing it would. Every previous entry
      // records the same surprise - task 45's F9 said this file needed no change, task 47 repeated it, task
      // 48's plan predicted the catalogue step would stay green, and task 49's FROZEN brief listed the whole
      // file as untouchable - because each measured the render-site pins and was blind to this one sitting
      // beside them. T52's phase 4 enumerated this file's pins by case title before implementing, and its
      // phase 5 went further: it looked for the "every key is RENDERED" instrument that line 279 refers to
      // and FOUND THAT NO SUCH TREE-WIDE PIN EXISTS - every other catalogue pin names `en.signIn`,
      // `en.callback` or `en.signedOut` and nothing else. So this set-equality case is the ONLY thing a new
      // catalogue section fires, which is exactly what happened: one failure, this one, and no complaint
      // about seven keys that were not yet rendered anywhere.
      // TASK 53 - the reset confirmation screen. `passwordReset.` sorts BEFORE `passwordResetRequest.`
      // because '.' is below 'R', which is why these sit here rather than after the group they read like.
      // TASK 55 - the change-password screen. `account.` sorts BEFORE `passwordReset.`
      'account.currentPasswordLabel',
      'account.failureMessage',
      // T56: the mismatch line, which is the screen's OWN copy for the one 400 whose problem
      // document carries a title and no detail. The policy line is NOT a key - it is the
      // server's sentence, shown verbatim, which is why R17 needs no catalogue entry.
      'account.mismatchMessage',
      'account.heading',
      'account.newPasswordLabel',
      'account.submit',
      'account.submitting',
      'account.success',
      // TASK 66 - six keys for the enrollment step. The provisioning URI itself is NOT a key: it is
      // server-issued secret material shown verbatim, which is why only its LABEL appears here.
      'mfa.beginFailureMessage',
      // TASK 67's five (R11 clause 2). The sixth consecutive task to arrive here, and the FIRST to arrive
      // knowing the sort order would surprise it: `confirmSuccessMessage` sorts BEFORE `confirming`,
      // because the comparator is `paths.sort()` - UTF-16 code units - and 'S' (0x53) precedes 'i' (0x69).
      // A locale-aware comparator would put them the other way round, so the order was derived from the
      // line above rather than from how the words read.
      'mfa.confirmAction',
      'mfa.confirmFailureMessage',
      'mfa.confirmSuccessMessage',
      'mfa.confirming',
      // TASK 71's ten (R12). Nine `disableX` keys sort before `disabling`, because the comparator is the
      // whole path and 'disable' + 'A'..'S' all precede 'disabl' + 'i'.
      'mfa.disableAction',
      'mfa.disableCodeRejectedMessage',
      'mfa.disableFailureMessage',
      'mfa.disableHeading',
      'mfa.disableIncompleteMessage',
      'mfa.disableIntro',
      'mfa.disablePasswordLabel',
      'mfa.disablePasswordRejectedMessage',
      'mfa.disableSuccessMessage',
      'mfa.disabling',
      'mfa.heading',
      'mfa.manualEntryHint',
      'mfa.provisioningUriLabel',
      'mfa.qrAccessibleName',
      // TASK 68's four (R11 clause 3). The CODES are not keys, for exactly the reason T66 recorded about
      // the provisioning URI: they are server-issued secret material shown verbatim. They sort here
      // because 'r' follows 'q' and precedes 's'.
      // TASK 70's five (R11's last clause). `accountLinkLabel` sorts FIRST in the group, before
      // `beginFailureMessage`, because the comparator is the whole path and 'a' < 'b'.
      'mfa.accountLinkLabel',
      'mfa.recoveryCodesAccessibleName',
      'mfa.recoveryCodesAcknowledgeLabel',
      'mfa.recoveryCodesCopiedMessage',
      'mfa.recoveryCodesCopyAction',
      'mfa.recoveryCodesCopyFailedMessage',
      'mfa.recoveryCodesHeading',
      'mfa.recoveryCodesMissingMessage',
      'mfa.recoveryCodesWarning',
      // TASK 72's eleven (R13). They sort between 'recoveryCodesWarning' and 'submitting' because the
      // comparator is the whole path: 'rec' < 'reg' < 'sub'. Within the group 'regenerateX' precedes
      // 'regenerating', since 'e' < 'i' at the tenth character.
      'mfa.regenerateAction',
      'mfa.regenerateCodeRejectedMessage',
      'mfa.regenerateFailureMessage',
      'mfa.regenerateHeading',
      'mfa.regenerateIncompleteMessage',
      'mfa.regenerateIntro',
      'mfa.regenerateNotEnrolledMessage',
      'mfa.regeneratePasswordLabel',
      'mfa.regeneratePasswordRejectedMessage',
      'mfa.regenerateSuccessMessage',
      'mfa.regenerating',
      'mfa.submitting',
      'mfa.totpCodeLabel',
      'passwordReset.failureAction',
      'passwordReset.failureMessage',
      'passwordReset.heading',
      'passwordReset.passwordLabel',
      'passwordReset.submit',
      'passwordReset.submitting',
      'passwordReset.success',
      'passwordReset.successAction',
      'passwordResetRequest.acknowledgedHeading',
      'passwordResetRequest.acknowledgedText',
      'passwordResetRequest.emailLabel',
      'passwordResetRequest.heading',
      'passwordResetRequest.submit',
      'passwordResetRequest.submitting',
      'passwordResetRequest.unsent',
      // TASK 74 - the API-key screen (R24). Nine keys; the requirement copy and its link are the two R24 names.
      'apiKeys.acknowledgeLabel',
      'apiKeys.active',
      'apiKeys.copiedMessage',
      'apiKeys.copyAction',
      'apiKeys.copyFailedMessage',
      'apiKeys.createdAtLabel',
      'apiKeys.dismissAction',
      'apiKeys.doesNotExpire',
      'apiKeys.expiresAtLabel',
      'apiKeys.failureMessage',
      'apiKeys.heading',
      'apiKeys.keyUnreadableMessage',
      'apiKeys.keyWarning',
      'apiKeys.lastUsedAtLabel',
      'apiKeys.listEmpty',
      'apiKeys.listFailure',
      'apiKeys.listLabel',
      'apiKeys.listLoading',
      'apiKeys.nameLabel',
      'apiKeys.nameRequired',
      'apiKeys.nameTooLong',
      'apiKeys.neverUsed',
      'apiKeys.noScopes',
      'apiKeys.prefixLabel',
      'apiKeys.requirementAction',
      'apiKeys.requirementMessage',
      'apiKeys.revokeAction',
      'apiKeys.revokeFailedMessage',
      'apiKeys.revokeNotFoundMessage',
      'apiKeys.revokeCancelAction',
      'apiKeys.revokeConfirmAction',
      'apiKeys.revokeConfirmMessage',
      'apiKeys.revokedMessage',
      'apiKeys.revokedAtLabel',
      'apiKeys.scopesLabel',
      'apiKeys.submit',
      'apiKeys.submitting',
      // TASK 81 - the admin area: the banner's link (shown to ADMIN and COMPLIANCE only) and the screen.
      'shell.admin',
      'admin.heading',
      'admin.explanation',
      // TASK 82 - the account lookup: its field and action, five labels, two verification words, six status
      // words, and the four outcome lines (found, not found, forbidden, failed).
      'admin.enterAccountId',
      'admin.lookupAction',
      'admin.lookupSubmitting',
      'admin.accountUuidLabel',
      'admin.emailLabel',
      'admin.emailVerifiedLabel',
      'admin.statusLabel',
      'admin.createdAtLabel',
      'admin.emailVerified',
      'admin.emailNotVerified',
      'admin.statusPendingVerification',
      'admin.statusActive',
      'admin.statusLocked',
      'admin.statusSuspended',
      'admin.statusDeleted',
      'admin.statusUnknown',
      'admin.accountFoundMessage',
      'admin.accountNotFoundMessage',
      'admin.accountForbiddenMessage',
      'admin.accountLookupFailedMessage',
      // TASK 83 - the delete on the shown account (frozen D7).
      'admin.deleteAction',
      'admin.deleteConfirmMessage',
      'admin.deleteCancelAction',
      'admin.deleteConfirmAction',
      'admin.deleteSubmitting',
      'admin.deletedMessage',
      'admin.deleteNotFoundMessage',
      'admin.deleteForbiddenMessage',
      'admin.deleteAlreadyDeletedMessage',
      'admin.deleteFailedMessage',
      // TASK 84 - activate on the shown account (frozen D6).
      'admin.activateAction',
      'admin.activateConfirmMessage',
      'admin.activateCancelAction',
      'admin.activateConfirmAction',
      'admin.activateSubmitting',
      'admin.activatedMessage',
      'admin.activateNotFoundMessage',
      'admin.activateForbiddenMessage',
      'admin.activateNoLongerPendingMessage',
      'admin.activateFailedMessage',
      // TASK 85 - suspend, shared by ADMIN's lookup and COMPLIANCE's ID-only form (frozen D4).
      'admin.suspendAction',
      'admin.suspendConfirmMessage',
      'admin.suspendCancelAction',
      'admin.suspendConfirmAction',
      'admin.suspendSubmitting',
      'admin.suspendSucceededMessage',
      'admin.suspendNotFoundMessage',
      'admin.suspendForbiddenMessage',
      'admin.suspendConflictMessage',
      'admin.suspendFailedMessage',
      // TASK 87 - unlock (frozen D3).
      'admin.unlockAction',
      'admin.unlockConfirmMessage',
      'admin.unlockCancelAction',
      'admin.unlockConfirmAction',
      'admin.unlockSubmitting',
      'admin.unlockSucceededMessage',
      'admin.unlockNotFoundMessage',
      'admin.unlockForbiddenMessage',
      'admin.unlockConflictMessage',
      'admin.unlockFailedMessage',
      'admin.complianceIdLabel',
      // TASK 86 - reinstate (frozen D6).
      'admin.reinstateAction',
      'admin.reinstateConfirmMessage',
      'admin.reinstateCancelAction',
      'admin.reinstateConfirmAction',
      'admin.reinstateSubmitting',
      'admin.reinstateSucceededMessage',
      'admin.reinstateNotFoundMessage',
      'admin.reinstateForbiddenMessage',
      'admin.reinstateAlreadyLiftedMessage',
      'admin.reinstateConflictMessage',
      // TASK 88 (frozen D4): the effective-roles row. Role names themselves are the server's, never keys.
      'admin.rolesLabel',
      'admin.rolesNone',
      'admin.rolesLoading',
      'admin.rolesFailed',
      // TASK 89 (frozen D5): assigning a role, twelve words.
      'admin.assignRoleLabel',
      'admin.assignRoleAction',
      'admin.assignRoleConfirmMessage',
      'admin.assignRoleCancelAction',
      'admin.assignRoleConfirmAction',
      'admin.assignRoleSubmitting',
      'admin.assignRoleSucceededMessage',
      'admin.assignRoleNotFoundMessage',
      'admin.assignRoleForbiddenMessage',
      'admin.assignRoleConflictMessage',
      'admin.assignRoleFailedMessage',
      'admin.assignRoleNameRefused',
      // TASK 90 (frozen D4): removing a direct role, nine words (its conflict shares the failed line).
      'admin.removeRoleAction',
      'admin.removeRoleConfirmMessage',
      'admin.removeRoleCancelAction',
      'admin.removeRoleConfirmAction',
      'admin.removeRoleSubmitting',
      'admin.removeRoleSucceededMessage',
      'admin.removeRoleNotFoundMessage',
      'admin.removeRoleForbiddenMessage',
      'admin.removeRoleFailedMessage',
      // TASK 91 (frozen D3, D4): assigning a template, twelve words.
      'admin.assignTemplateLabel',
      'admin.assignTemplateAction',
      'admin.assignTemplateConfirmMessage',
      'admin.assignTemplateCancelAction',
      'admin.assignTemplateConfirmAction',
      'admin.assignTemplateSubmitting',
      'admin.assignTemplateSucceededMessage',
      'admin.assignTemplateNotFoundMessage',
      'admin.assignTemplateForbiddenMessage',
      'admin.assignTemplateConflictMessage',
      'admin.assignTemplateFailedMessage',
      'admin.assignTemplateNameRefused',
      // TASK 92 (frozen D4): removing a template, nine words.
      'admin.removeTemplateAction',
      'admin.removeTemplateConfirmMessage',
      'admin.removeTemplateCancelAction',
      'admin.removeTemplateConfirmAction',
      'admin.removeTemplateSubmitting',
      'admin.removeTemplateSucceededMessage',
      'admin.removeTemplateNotFoundMessage',
      'admin.removeTemplateForbiddenMessage',
      'admin.removeTemplateFailedMessage',
      // TASK 93 (frozen D5): creating a role, fourteen words.
      'admin.createRoleIntro',
      'admin.createRoleNameLabel',
      'admin.createRoleDescriptionLabel',
      'admin.createRoleAction',
      'admin.createRoleConfirmMessage',
      'admin.createRoleCancelAction',
      'admin.createRoleConfirmAction',
      'admin.createRoleSubmitting',
      'admin.createRoleSucceededMessage',
      'admin.createRoleConflictMessage',
      'admin.createRoleForbiddenMessage',
      'admin.createRoleFailedMessage',
      'admin.createRoleNameRefused',
      'admin.createRoleDescriptionRefused',
      // TASK 94 (frozen D4, D7): the list of every role, seven words.
      'admin.roleListLabel',
      'admin.roleListNameLabel',
      'admin.roleListDescriptionLabel',
      'admin.roleListLoading',
      'admin.roleListFailed',
      'admin.roleListEmpty',
      'admin.roleNamePadded',
      // TASK 95 (frozen D3, D6, D8): creating a role template, twenty words.
      'admin.createTemplateIntro',
      'admin.createTemplateNameLabel',
      'admin.createTemplateDescriptionLabel',
      'admin.createTemplateRolesIntro',
      'admin.createTemplateRolesWaiting',
      'admin.createTemplateRolesNone',
      'admin.createTemplateAction',
      'admin.createTemplateConfirmMessage',
      'admin.createTemplateRolesListLabel',
      'admin.createTemplateCancelAction',
      'admin.createTemplateConfirmAction',
      'admin.createTemplateSubmitting',
      'admin.createTemplateSucceededMessage',
      'admin.createTemplateConflictMessage',
      'admin.createTemplateNotFoundMessage',
      'admin.createTemplateForbiddenMessage',
      'admin.createTemplateFailedMessage',
      'admin.createTemplateNameRefused',
      'admin.createTemplateDescriptionRefused',
      'admin.createTemplateRolesRefused',
      // TASK 96 (frozen D2, D4): the list of every template, seven words.
      'admin.templateListLabel',
      'admin.templateListNameLabel',
      'admin.templateListDescriptionLabel',
      'admin.templateListRolesLabel',
      'admin.templateListLoading',
      'admin.templateListFailed',
      'admin.templateListEmpty',
      // TASK 97 (frozen D4-D6): the audit log, twenty words.
      'admin.auditIntro',
      'admin.auditFilterLabel',
      'admin.auditFilterAction',
      'admin.auditFilterRefused',
      'admin.auditFilterApplied',
      'admin.auditListLabel',
      'admin.auditWhenLabel',
      'admin.auditEventLabel',
      'admin.auditOutcomeLabel',
      'admin.auditOutcomeSucceeded',
      'admin.auditOutcomeFailed',
      'admin.auditAccountLabel',
      'admin.auditActorLabel',
      'admin.auditNameLabel',
      'admin.auditLoading',
      'admin.auditFailed',
      'admin.auditEmpty',
      'admin.auditPage',
      'admin.auditNewerAction',
      'admin.auditOlderAction',
      'admin.reinstateFailedMessage',
      'admin.complianceExplanation',
      // TASK 98 - the invoices: the banner's link (MERCHANT only), the screen, six field labels and the None word,
      // six state words (HELD is 'On hold', L8), and the loading, failed and empty lines.
      'shell.invoices',
      'invoices.heading',
      'invoices.listLabel',
      'invoices.referenceLabel',
      'invoices.referenceNone',
      'invoices.stateLabel',
      'invoices.amountLabel',
      'invoices.tokenLabel',
      'invoices.chainLabel',
      'invoices.createdLabel',
      'invoices.stateOpen',
      'invoices.statePaid',
      'invoices.stateUnderpaid',
      'invoices.stateOverpaid',
      'invoices.stateExpired',
      'invoices.stateHeld',
      'invoices.loading',
      'invoices.failed',
      'invoices.empty',
      // TASK 103 - each invoice row's link to its detail.
      'invoices.viewLabel',
      // TASK 100 - one invoice: its heading, the two fields the list does not show (Pay to, Expires), the two
      // shortfall labels, and the loading, failed, not-found and payments-failed lines. The shared field labels and
      // state words are read from `invoices`, so they are not repeated.
      'invoice.heading',
      'invoice.payToLabel',
      'invoice.expiresLabel',
      'invoice.paidLabel',
      'invoice.shortByLabel',
      'invoice.loading',
      'invoice.failed',
      'invoice.notFound',
      'invoice.paymentsFailed',
      // TASK 101 - the excess's label; Paid is shared with the shortfall.
      'invoice.overByLabel',
      // TASK 105 - the payments section's three labels, the six step names, and the two status words that differ.
      'invoice.paymentsLabel',
      'invoice.paymentStateLabel',
      'invoice.paymentStepsLabel',
      'paymentState.created',
      'paymentState.watching',
      'paymentState.seen',
      'paymentState.confirming',
      'paymentState.finalized',
      'paymentState.attested',
      'paymentState.finalizedStatus',
      'paymentState.held',
      // TASK 106 - the moved-back line's label.
      'invoice.movedBackLabel',
      // TASK 110 - the changed-status announcement.
      'invoice.paymentStatusChanged',
      // TASK 111 - held with no receipt.
      'paymentState.heldNoReceipt',
      // TASK 114 - the receipt link, and the receipt screen's heading, three lines and sixteen labels.
      'invoice.viewReceipt',
      'receipt.heading',
      'receipt.loading',
      'receipt.failed',
      'receipt.notFound',
      'receipt.receiptUuidLabel',
      'receipt.invoiceUuidLabel',
      'receipt.paymentUuidLabel',
      'receipt.merchantAccountUuidLabel',
      'receipt.chainLabel',
      'receipt.txHashLabel',
      'receipt.tokenLabel',
      'receipt.tokenDecimalsLabel',
      'receipt.amountLabel',
      'receipt.amountBaseUnitsLabel',
      'receipt.payToLabel',
      'receipt.fromLabel',
      'receipt.finalizedAtLabel',
      'receipt.signatureLabel',
      'receipt.kmsKeyIdLabel',
      'receipt.signedAtLabel',
      // TASK 123 - the notifications screen: its heading, its list's label, and three lines.
      'notifications.heading',
      'notifications.listLabel',
      'notifications.loading',
      'notifications.empty',
      'notifications.failed',
      'notifications.reconnecting',
      // TASK 121 - the address-poisoning warning.
      'invoice.addressPoisoningWarning',
      // TASK 119 - a payment's confirmation count.
      'invoice.confirmationsLabel',
      // TASK 115 - the payment's status beside the receipt, and its unknown line.
      'receipt.paymentStatus',
      'receipt.statusFailed',
      // TASK 104 - the create form: the chain legend and its two options, five field labels, the submit, the creating
      // and not-created lines, and six refusals.
      'invoiceCreate.chainLegend',
      'invoiceCreate.chainEthereum',
      'invoiceCreate.chainTron',
      'invoiceCreate.tokenLabel',
      'invoiceCreate.decimalsLabel',
      'invoiceCreate.amountLabel',
      'invoiceCreate.payToLabel',
      'invoiceCreate.referenceLabel',
      'invoiceCreate.submit',
      'invoiceCreate.creating',
      'invoiceCreate.notCreated',
      'invoiceCreate.chainRequired',
      'invoiceCreate.tokenRequired',
      'invoiceCreate.decimalsInvalid',
      'invoiceCreate.amountInvalid',
      'invoiceCreate.payToRequired',
      'invoiceCreate.referenceTooLong',
      // TASK 129 - the export form: its note, two labels, the submit, three outcome lines and two refusals.
      'export.note',
      'export.fromLabel',
      'export.toLabel',
      'export.submit',
      'export.preparing',
      'export.saved',
      'export.failed',
      'export.dayInvalid',
      'export.orderInvalid',
    ].sort());
  });

  it('holds no user-facing copy in any primitive (L11)', async () => {
    const copy = Object.values(en).flatMap((group) => Object.values(group as Record<string, string>));
    for (const file of PRIMITIVE_FILES) {
      const code = withoutComments(await read(file));
      for (const sentence of copy) {
        expect(code, `${file} spells "${sentence}" instead of taking it as children`)
          .not.toMatch(spelledOut(sentence));
      }
      expect(code, `${file} reads the catalogue, so a primitive decides what a screen says`)
        .not.toMatch(/useTranslation|\bt\(/);
    }
  });

  it('CONTROL: the copy scan reads words, not identifiers that contain them (task 43)', () => {
    // CORRECTED BY MEASUREMENT, NOT BY REVIEW. The scan was a plain `toContain`, and task 43 added the
    // first catalogue string that is a single WORD - 'Password'. `PasswordField.tsx` was then reported as
    // spelling its own screen's copy, because the word is a substring of the component's name. The claim
    // was never about substrings: it is that a primitive must not SPELL a sentence it should take as
    // children, and a sentence is spelled in a string literal or as JSX text. Both directions are pinned
    // here, because loosening a scan is exactly the edit that needs a control beside it.
    expect("export const PasswordField = forwardRef(function PasswordField() {})")
      .not.toMatch(spelledOut('Password'));
    expect('<label>Password</label>', 'JSX text is how copy is spelled, and the scan must see it')
      .toMatch(spelledOut('Password'));
    expect("const label = 'Password';", 'a string literal is the other way, and the scan must see it')
      .toMatch(spelledOut('Password'));
    // And a multi-word sentence is unaffected by the change: it was caught before and still is.
    expect('<p>Check your email to finish creating your account.</p>')
      .toMatch(spelledOut('Check your email to finish creating your account.'));
  });
});

// ==========================================================================================================
// AC10 — rendering a screen touches no storage and no network
// ==========================================================================================================

describe('T173 AC10: the primitive layer added no side effect', () => {
  it.each([
    ['SignedOutScreen', <SignedOutScreen />],
    ['SignInScreen', <SignInScreen />],
    ['RateLimitNotice', <RateLimitNotice notice={createRateLimitNotice()} />],
  ] as const)('writes no storage and makes no request while %s renders (phase 11, F12)', async (_name, element) => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    await mount(element);

    expect(setItem).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  // `CallbackScreen` is deliberately absent: its whole job is an effect that reads storage and calls the
  // token endpoint, so including it would mean asserting it does not do the thing it exists to do.

  it('declares no storage key and no endpoint in any primitive', async () => {
    for (const file of PRIMITIVE_FILES) {
      const code = withoutComments(await read(file));
      for (const forbidden of [/sessionStorage/, /localStorage/, /\bfetch\s*\(/, /themistra\./, /https?:\/\//]) {
        expect(code, `${file} reaches for ${forbidden.source}`).not.toMatch(forbidden);
      }
    }
  });
});

// ==========================================================================================================
// AC9 — the contrast claim, computed from the stylesheet's own declarations (§6d)
// ==========================================================================================================

/** sRGB hex to WCAG relative luminance (WCAG 2.1 §1.4.3's definition, not a perceptual approximation). */
function luminance(hex: string): number {
  const channels = [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255);
  const linear = channels.map((value) =>
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!;
}

function contrast(a: string, b: string): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

async function themeColours(): Promise<Record<string, string>> {
  const css = await read('app/styles.css');
  const block = css.slice(css.indexOf('@theme'));
  const found: Record<string, string> = {};
  for (const match of block.matchAll(/--color-([a-z-]+):\s*(#[0-9a-fA-F]{6});/g)) {
    found[match[1]!] = match[2]!;
  }
  return found;
}

describe('T173 AC9: the three frozen pairs clear WCAG AA, computed not asserted', () => {
  const PAIRS = [
    { fore: 'text', back: 'surface', least: 4.5, why: 'body text, WCAG AA 1.4.3' },
    { fore: 'text-inverse', back: 'accent', least: 4.5, why: "the one control's label" },
    { fore: 'focus', back: 'surface', least: 3, why: 'focus indicator, WCAG 2.1 1.4.11 non-text contrast' },
  ] as const;

  it('declares the six colour tokens the brief froze, and no more', async () => {
    expect(Object.keys(await themeColours()).sort())
      .toEqual(['accent', 'focus', 'muted', 'surface', 'text', 'text-inverse']);
  });

  it.each(PAIRS)('clears $least:1 for --color-$fore on --color-$back ($why)', async ({ fore, back, least }) => {
    const colours = await themeColours();
    const ratio = contrast(colours[fore]!, colours[back]!);
    // THE COMPUTED NUMBER GOES IN THE MESSAGE (phase 7 F1). Four comments in styles.css stated ratios that
    // were wrong while every threshold held, so an assertion that merely passed told nobody.
    expect(ratio, `--color-${fore} (${colours[fore]}) on --color-${back} (${colours[back]}) is `
      + `${ratio.toFixed(2)}:1, under the ${least}:1 this pair needs`).toBeGreaterThanOrEqual(least);
  });

  it('states each ratio correctly in the stylesheet\'s own comments (phase 7 F1)', async () => {
    const colours = await themeColours();
    const css = await read('app/styles.css');
    for (const { fore, back } of PAIRS) {
      const stated = contrast(colours[fore]!, colours[back]!).toFixed(1);
      expect(css, `the comment for --color-${fore} on --color-${back} does not state the computed `
        + `${stated}:1, so the prose disagrees with the arithmetic`).toContain(`${stated}:1`);
    }
  });

  it('CONTROL: a pair just under 4.5:1 is reported as failing', () => {
    // #767676 on white is the canonical boundary case: 4.54:1 passes, #777777 is 4.48:1 and does not.
    expect(contrast('#777777', '#ffffff')).toBeLessThan(4.5);
    expect(contrast('#767676', '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 1);
    expect(contrast('#ffffff', '#ffffff')).toBeCloseTo(1, 5);
  });
});

// ==========================================================================================================
// AC14 / AC15 — the build emits the stylesheet, and the two dependencies are pinned exactly
// ==========================================================================================================

describe('T173 AC14/AC15: the stylesheet reaches the built output', () => {
  it('emits a non-empty CSS asset, links it from index.html, and compiles the tokens into it', async () => {
    const outDir = await mkdtemp(join(tmpdir(), 'checky-t173-css-'));
    try {
      await build({
        root: frontendDir,
        configFile: join(frontendDir, 'vite.config.ts'),
        logLevel: 'silent',
        build: { outDir, emptyOutDir: true },
      });

      const assets = await readdir(join(outDir, 'assets'));
      const stylesheets = assets.filter((name) => name.endsWith('.css'));
      expect(stylesheets, 'the build emitted no CSS asset, so no screen is styled in production')
        .toHaveLength(1);

      const css = await readFile(join(outDir, 'assets', stylesheets[0]!), 'utf8');
      expect(css.length, 'the emitted stylesheet is empty').toBeGreaterThan(1000);
      // The utilities and the tokens, both: a typo'd Tailwind class emits NOTHING and fails silently, which
      // jsdom can never see. This is the only place in the repository where that is measurable.
      for (const token of ['--color-surface', '--color-accent', '--text-step-0']) {
        expect(css, `the @theme token ${token} did not reach the build`).toContain(token);
      }
      // EVERY required utility, not a sample: a typo'd Tailwind class emits NOTHING and fails silently, and
      // jsdom can never see it. Backslashes are stripped because the emitted selector escapes the colon -
      // `.focus-visible\:outline-2` - so a literal match would fail on exactly the classes F4 cares about.
      const flat = css.replaceAll('\\', '');
      const required = [...new Set([
        ...Object.values(REQUIRED_UTILITIES).flat(),
        'focus-visible:outline-2',
        'focus-visible:outline-focus',
      ])];
      expect(required.length, 'the required-utility table emptied, so this case asserts nothing')
        .toBeGreaterThan(8);
      for (const utility of required) {
        expect(flat, `the utility ${utility} emitted no rule, so it is a typo rather than a class`)
          .toContain(utility);
      }

      const html = await readFile(join(outDir, 'index.html'), 'utf8');
      // `rel="stylesheet"` IS PART OF THE CLAIM (phase 11, F3). `<link href="...css">` with no rel is not a
      // stylesheet to a browser; it is an unused resource hint. The old pattern accepted it, so the case
      // could have passed on a build that shipped the CSS and never applied it.
      const links = [...html.matchAll(/<link\b[^>]*>/g)].map((match) => match[0]);
      const sheets = links.filter((tag) => /\brel="stylesheet"/.test(tag) && /\.css"/.test(tag));
      expect(sheets, 'index.html has no rel="stylesheet" link, so the CSS is emitted but never applied')
        .toHaveLength(1);
      expect(sheets[0], 'the stylesheet link does not point at the emitted asset')
        .toContain(`href="/app/assets/${stylesheets[0]}"`);
    } finally {
      await rm(outDir, { recursive: true, force: true });
    }
  }, 120_000);

  it('pins tailwindcss and @tailwindcss/vite exactly, as devDependencies (AC15, challenge F13)', async () => {
    const pkg = JSON.parse(await readFile(join(frontendDir, 'package.json'), 'utf8')) as {
      dependencies?: Record<string, string>;
      devDependencies: Record<string, string>;
    };
    for (const name of ['tailwindcss', '@tailwindcss/vite']) {
      expect(pkg.devDependencies[name], `${name} is not a devDependency`).toMatch(/^\d+\.\d+\.\d+$/);
      expect(pkg.dependencies ?? {}, `${name} ships as a runtime dependency`).not.toHaveProperty(name);
    }
    expect(pkg.devDependencies.tailwindcss, 'the plugin and the engine are on different versions')
      .toBe(pkg.devDependencies['@tailwindcss/vite']);
  });

  it('keeps one stylesheet in the whole of src/ (AC12)', async () => {
    const entries = await readdir(srcDir, { withFileTypes: true, recursive: true });
    const sheets = entries
      .filter((entry) => entry.isFile() && /\.(css|scss|sass|less)$/.test(entry.name))
      .map((entry) => relative(srcDir, join(entry.parentPath, entry.name)));
    expect(sheets).toEqual(['app/styles.css']);
  });
});
