"""T71 mutation harness - R12: the current password AND a valid code, BEFORE calling disable.

THIRTY-FIFTH COPY of the machinery (OQ-T32-4).

IT REVERTS WITH `git checkout`. COMMIT YOUR TESTS FIRST.
REVERT_PATHS IS `frontend/src` ONLY - no contract and no spec mutation.

WHAT THIS HARNESS IS AIMED AT. R12's whole content is in the word BEFORE, and the thing that makes it
hard to measure is that the SERVER would refuse an incomplete body too. A suite that watched the server's
answer would be green against a client that sent whatever it had. So the first family is about requests
that LEAVE:

  - THE CALL GOES WITHOUT BOTH CREDENTIALS. Guard deleted, `||` flipped to `&&`, the emptiness test run
    against the untrimmed value. TR-T71-1 to -5.
  - THE ONE-PER-ACTION GUARD. Three rows, and TWO OF THEM ARE BUGS THIS TASK ACTUALLY HAD: the guard read
    a render value, so two clicks in one React batch both passed it (-9); and the first fix latched the
    ref before the completeness check, wedging the form shut forever after one local refusal (-10).
  - THE OUTCOME IS MISREPORTED. A 400 reported as success is the most damaging single row in the table -
    the visitor is told two-factor authentication is off while it is on, and will not look again.
    TR-T71-14 to -18.
  - THE TWO REJECTIONS ARE CONFLATED. This suite asserts a distinction `confirm` deliberately refuses,
    so these rows are the evidence that the distinction is real and not a preference. TR-T71-15 to -17.
  - THE CREDENTIALS LINGER. Not cleared on success, or cleared on FAILURE, which costs the visitor what
    they typed at the one moment they need it. TR-T71-19, -20.
  - THE 401 ENDS THE SESSION. Both halves: the declaration removed (-33), and `isFinal401` made
    unconditional so a genuinely expired token stops renewing (-34) - the second is the row that keeps
    the declaration from being too strong.

FOUR ROWS EXIST BECAUSE OF SOMETHING FOUND WHILE BUILDING, not afterwards:

  - TR-T71-9 and -10 are the two bugs above, put back so a reader cannot undo either fix by tidying.
  - TR-T71-32 moves the condition INSIDE `t()`. It is behaviourally identical and the screen renders the
    same words - and it makes both keys invisible to every catalogue-usage scan in this package, which is
    how `mfa.confirmAction` briefly fell out of the used set during Phase 6.
  - TR-T71-40 restores `urn:themistra:mfa-already-enrolled`, the problem type two suites sent for two
    tasks and the server has never sent. It survived because nothing read the `type` on that path.

EVERY ANCHOR WAS READ OUT OF ITS TARGET WITH grep, NOT TYPED (this project's standing lesson), and
`preflight()` asserts a single match for each before any verdict prints. A 0-match prints BROKEN, and
BROKEN IS NOT A SURVIVOR - the run would still end `survivors: none` with the score overstated.

AND THE PER-CASE AUDIT IS BUILT IN FROM THE START. A kill count answers "did every row die?". It does not
answer "is every case measured?", and only the second question finds a vacuous case.
"""

import os
import re
import signal
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[5]
FRONTEND = REPO / "frontend"

SCREEN = "frontend/src/features/mfa/MfaEnrollmentScreen.tsx"
CLIENT = "frontend/src/api/client.ts"
BOUNDARY = "frontend/src/api/sessionBoundary.ts"
CATALOGUE = "frontend/src/i18n/catalogue.ts"
ROUTES = "frontend/src/app/routes.tsx"
SUITE = "frontend/src/features/mfa/disableMfaRequiresPasswordAndCode.test.tsx"
T66SUITE = "frontend/src/features/mfa/enrollmentBeginShowsProvisioningUriAndQr.test.tsx"
T68SUITE = "frontend/src/features/mfa/voluntaryEnrollmentShowsRecoveryCodesExactlyOnce.test.tsx"
T70SUITE = "frontend/src/features/mfa/recoveryCodesRequireAcknowledgement.test.tsx"
BUDGET = "frontend/src/auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx"

REVERT_PATHS = ["frontend/src"]

# RE-DERIVED, NOT COPIED. The thirty-third copy arrived with the previous task's suite still named here,
# which credited twenty-three rows to the wrong suite while reading as though the column meant something.
OWN_TESTS = [
    "src/features/mfa/disableMfaRequiresPasswordAndCode.test.tsx",
]

CANARIES = {"TR-T71-41"}
UNFALSIFIABLE = set()

FILES = []
KNOWN_ENVIRONMENTAL_FAILURES = set()
EXPECTED_BASELINE_FAILURES = 0  # of 2598

MUTANTS = [
    # --- THE CALL GOES WITHOUT BOTH CREDENTIALS (AC2, R12's "before") -------------------------------
    ("TR-T71-1 the completeness guard is deleted, so submitting an empty form sends an empty credential "
     "pair and lets the SERVER refuse it. THE ROW THIS WHOLE TASK EXISTS FOR: the server would indeed "
     "refuse, so every assertion about the server's answer stays green while R12 is not met",
     SCREEN, "    if (disablePassword === '' || trimmedCode === '') {\n"
     "      setDisableRejection('incomplete');\n      setFailureContext('disable');\n"
     "      setStatus('failure');\n      return;\n    }\n",
     "", "own"),

    ("TR-T71-2 `||` becomes `&&`, so only a form missing BOTH values is refused. A password with no code "
     "goes - the single most likely shape of a half-filled form, since the password is the first field",
     SCREEN, "    if (disablePassword === '' || trimmedCode === '') {",
     "    if (disablePassword === '' && trimmedCode === '') {", "own"),

    ("TR-T71-3 the emptiness test reads the UNTRIMMED code, so a code of three spaces counts as present "
     "and is sent. `TotpCodeRequest.code` is `@NotBlank`, so the server refuses it - after a round trip "
     "the client could have saved, and with a verdict the visitor has to interpret",
     SCREEN, "    if (disablePassword === '' || trimmedCode === '') {",
     "    if (disablePassword === '' || disableCode === '') {", "own"),

    ("TR-T71-4 the PASSWORD is trimmed too, so a password that legitimately begins or ends with a space - "
     "nothing forbids one, and a password manager may hold one - is refused locally with a line saying it "
     "is missing. The client decides a question that is the server's",
     SCREEN, "    if (disablePassword === '' || trimmedCode === '') {",
     "    if (disablePassword.trim() === '' || trimmedCode === '') {", "own"),

    ("TR-T71-5 the untrimmed code is SENT, after the trimmed one was validated. A pasted code with a "
     "trailing newline passes the guard and is rejected by the server, so the screen tells the visitor "
     "their code was wrong when what was wrong was the paste",
     SCREEN, "        body: { currentPassword: disablePassword, code: trimmedCode },",
     "        body: { currentPassword: disablePassword, code: disableCode },", "own"),

    # --- THE 409 IS THE ONLY ENROLLMENT SIGNAL (AC1) ------------------------------------------------
    ("TR-T71-6 the branch reads 410 instead of 409, so an enrolled visitor gets the begin-failure screen "
     "and there is NO WAY to turn two-factor authentication off anywhere in the application",
     SCREEN, "        if (response.status === 409) {",
     "        if (response.status === 410) {", "own"),

    ("TR-T71-7 the `return` after the 409 branch is dropped, so the screen sets `offering` and then falls "
     "through to the begin-failure path - the disable form appears under a failure message",
     SCREEN, "        if (response.status === 409) {\n          setStatus('offering');\n          return;\n        }",
     "        if (response.status === 409) {\n          setStatus('offering');\n        }", "own"),

    ("TR-T71-8 any non-ok answer means enrolled, so a 500 offers a disable form. The visitor types their "
     "password and a live code into a screen that reached no conclusion about their account",
     SCREEN, "        if (response.status === 409) {",
     "        if (!response.ok) {", "own"),

    # --- ONE REQUEST PER ACTION. TWO OF THESE THREE ARE BUGS THIS TASK HAD -------------------------
    ("TR-T71-9 THE BUG THE SUITE FOUND, PUT BACK: the guard reads `status`, a RENDER value, so two clicks "
     "dispatched before React commits the first `setStatus` both pass it. Two removals leave for one "
     "action, the second against an enrollment that no longer exists, and the FAILURE arrives last",
     SCREEN, "    if (removing.current) return;",
     "    if (status === 'disabling') return;", "own"),

    ("TR-T71-10 THE BUG MY FIRST FIX INTRODUCED, PUT BACK: the ref is raised before the completeness "
     "check, so one local refusal latches it and the form is wedged shut for the rest of the screen's "
     "life - a visitor who submits early can never disable anything",
     SCREEN, "    if (removing.current) return;",
     "    if (removing.current) return;\n    removing.current = true;", "own"),

    ("TR-T71-11 the ref is never lowered on the response, so a REJECTED attempt cannot be retried. The "
     "visitor mistypes one digit and the form stops working, with no sign that it has",
     SCREEN, "      .then(({ response }) => {\n        removing.current = false;",
     "      .then(({ response }) => {", "own"),

    # --- THE BODY (AC3) ---------------------------------------------------------------------------
    ("TR-T71-12 the two credentials are swapped in the body, so the password is sent as the code. Both "
     "fields are present and the request is well-formed, so only a test that reads the body can see it",
     SCREEN, "        body: { currentPassword: disablePassword, code: trimmedCode },",
     "        body: { currentPassword: trimmedCode, code: disablePassword },", "own"),

    ("TR-T71-13 a third field rides along in the body. Harmless today and exactly how a credential ends "
     "up somewhere nobody meant to send it",
     SCREEN, "        body: { currentPassword: disablePassword, code: trimmedCode },",
     "        body: { currentPassword: disablePassword, code: trimmedCode, "
     "confirmPassword: disablePassword } as never,", "own"),

    # --- THE OUTCOME IS MISREPORTED (AC4, AC5) ----------------------------------------------------
    ("TR-T71-14 THE MOST DAMAGING ROW IN THE TABLE. Anything under 500 is success, so a 400 - a WRONG "
     "PASSWORD - is reported as 'two-factor authentication is off'. The visitor believes a protection is "
     "gone when it is in place, or that it is gone when they wanted it gone, and will not look again",
     SCREEN, "        if (response.status === 204) {",
     "        if (response.status < 500) {", "own"),

    ("TR-T71-15 both rejections become 'code', so a visitor whose PASSWORD was wrong is sent to re-read "
     "an authenticator app that was working perfectly",
     SCREEN, "          response.status === 400 ? 'password' : response.status === 401 ? 'code' : 'unknown');",
     "          response.status === 400 ? 'code' : response.status === 401 ? 'code' : 'unknown');", "own"),

    ("TR-T71-16 both rejections become 'password', so a mistyped digit reads as a wrong password - and "
     "the visitor starts doubting the credential that was right",
     SCREEN, "          response.status === 400 ? 'password' : response.status === 401 ? 'code' : 'unknown');",
     "          response.status === 400 ? 'password' : response.status === 401 ? 'password' : 'unknown');",
     "own"),

    ("TR-T71-17 an undeclared status is reported as a wrong code, which is a specific accusation made "
     "about a credential no server judged",
     SCREEN, "          response.status === 400 ? 'password' : response.status === 401 ? 'code' : 'unknown');",
     "          response.status === 400 ? 'password' : 'code');", "own"),

    ("TR-T71-18 a TRANSPORT failure is reported as success. Nothing reached the server, nothing changed, "
     "and the screen says two-factor authentication is off",
     SCREEN, "      }, () => {\n        removing.current = false;\n        // A transport failure reaches "
     "no server, so no credential was judged.\n        setDisableRejection('unknown');\n"
     "        setStatus('failure');",
     "      }, () => {\n        removing.current = false;\n        setStatus('disabled');", "own"),

    # THE ROW THAT SURVIVED THE FIRST RUN. AC6's two behavioural claims - nothing in the DOM, nothing in
    # the URL - hold whether or not the state was cleared, because the form has UNMOUNTED by then. There
    # is no observable difference at all: no DOM, no URL, no store, and `status` is terminal so the form
    # never returns. AC6 gained a source pin over the success arm, which says what it is, and the probe
    # that the form is really gone - so the two older claims no longer read as though they measured this.
    ("TR-T71-19 the credentials are not cleared on success, so a password sits in component state - and "
     "in React's tree - for a form that is no longer on screen and can never be submitted again",
     SCREEN, "          setDisablePassword('');\n          setDisableCode('');",
     "", "own"),

    ("TR-T71-20 the fields are cleared on REJECTION instead, so a visitor who mistyped one digit loses "
     "their password too and retypes both. It looks like tidiness and it is the retry made expensive",
     SCREEN, "        setDisableRejection(\n"
     "          response.status === 400 ? 'password' : response.status === 401 ? 'code' : 'unknown');",
     "        setDisablePassword('');\n        setDisableCode('');\n        setDisableRejection(\n"
     "          response.status === 400 ? 'password' : response.status === 401 ? 'code' : 'unknown');",
     "own"),

    # --- FOCUS AND THE ACCESSIBLE FORM (AC8) ------------------------------------------------------
    ("TR-T71-21 a rejection moves focus to the heading, which takes it OFF the field the visitor is about "
     "to correct. T67 settled this for the confirm step; with two fields it matters more",
     SCREEN, "    if (disableRejection === 'code') codeRef.current?.focus();",
     "    if (disableRejection === 'code') headingRef.current?.focus();", "own"),

    ("TR-T71-22 the two rejections focus each other's field, so the server refused the password and the "
     "cursor lands in the code box",
     SCREEN, "    if (disableRejection === 'code') codeRef.current?.focus();\n"
     "    else if (disableRejection === 'password' || disableRejection === 'incomplete') {\n"
     "      passwordRef.current?.focus();\n    }",
     "    if (disableRejection === 'code') passwordRef.current?.focus();\n"
     "    else if (disableRejection === 'password' || disableRejection === 'incomplete') {\n"
     "      codeRef.current?.focus();\n    }", "own"),

    ("TR-T71-23 an incomplete form moves focus nowhere, so a keyboard visitor is told something is "
     "missing and left wherever they were",
     SCREEN, "    else if (disableRejection === 'password' || disableRejection === 'incomplete') {",
     "    else if (disableRejection === 'password') {", "own"),

    ("TR-T71-24 the heading effect loses `offering`, so the screen silently becomes a DIFFERENT screen - "
     "a form that turns protection off - with focus left where the previous view had it",
     SCREEN, "    if (status === 'ready' || status === 'confirmed'\n"
     "      || status === 'offering' || status === 'disabled') headingRef.current?.focus();",
     "    if (status === 'ready' || status === 'confirmed'\n"
     "      || status === 'disabled') headingRef.current?.focus();", "own"),

    ("TR-T71-25 both fields are marked invalid on any rejection, so the one the server ACCEPTED is "
     "announced as wrong - and a screen reader user corrects the credential that was right",
     SCREEN, "                  aria-invalid={disableRejection === 'password' && disableFailed}",
     "                  aria-invalid={disableFailed}", "own"),

    ("TR-T71-26 the code field stops pointing at the explanation, so a field reached by rotor announces "
     "itself invalid with no reason attached",
     SCREEN, "                  aria-invalid={disableRejection === 'code' && disableFailed}\n"
     "                  aria-describedby={disableFailed ? 'mfa-disable-failure' : undefined}",
     "                  aria-invalid={disableRejection === 'code' && disableFailed}", "own"),

    ("TR-T71-27 the rejection line loses its `id`, so every `aria-describedby` on the form dangles - the "
     "attribute is still there, still looks right, and resolves to nothing",
     SCREEN, "          ? <Text id=\"mfa-disable-failure\">{t('mfa.disableCodeRejectedMessage')}</Text> : null}",
     "          ? <Text>{t('mfa.disableCodeRejectedMessage')}</Text> : null}", "own"),

    # --- ANNOUNCEMENT (AC4) -----------------------------------------------------------------------
    ("TR-T71-28 the success line moves OUT of the live region and renders as ordinary content, so the one "
     "signal a visitor who cannot see the screen has is the form's silent disappearance",
     SCREEN, "        {status === 'disabled' ? <Text>{t('mfa.disableSuccessMessage')}</Text> : null}",
     "", "own"),

    ("TR-T71-29 the in-flight line is dropped, so a slow network looks like a dead button and the visitor "
     "clicks again - which the ref now stops, leaving them with no feedback at all",
     SCREEN, "        {status === 'disabling' ? <Text>{t('mfa.disabling')}</Text> : null}",
     "", "own"),

    # --- THE WORDS (AC9) --------------------------------------------------------------------------
    ("TR-T71-30 the heading keeps saying 'Set up an authenticator app' while the form underneath turns one "
     "off. The screen's two jobs read as one, and the destructive one is unlabelled",
     SCREEN, "        {offeringDisable || status === 'disabled' ? t('mfa.disableHeading') : t('mfa.heading')}",
     "        {t('mfa.heading')}", "own"),

    ("TR-T71-31 the submit says 'Confirm' on the disable form, so the button that removes a protection is "
     "labelled like the one that adds it",
     SCREEN, "              {offeringDisable ? t('mfa.disableAction') : t('mfa.confirmAction')}",
     "              {t('mfa.confirmAction')}", "own"),

    ("TR-T71-32 the condition moves INSIDE `t()`. The screen renders identical words and every "
     "catalogue-usage scan in this package goes blind to both keys, because they only see literal "
     "`t('key')` forms - which is how `mfa.confirmAction` fell out of the used set during Phase 6",
     SCREEN, "              {offeringDisable ? t('mfa.disableAction') : t('mfa.confirmAction')}",
     "              {t(offeringDisable ? 'mfa.disableAction' : 'mfa.confirmAction')}", "own"),

    # --- THE 401 MUST NOT END THE SESSION, AND MUST STILL BE ABLE TO (AC7) ------------------------
    ("TR-T71-33 the declaration is removed, so a mistyped digit renews the session, re-sends, takes the "
     "second 401 as final and signs the visitor out - telling them their session expired",
     CLIENT, "  'DELETE /accounts/me/mfa/totp',\n", "", "own"),

    ("TR-T71-34 `isFinal401` stops reading the challenge header, so membership alone makes every 401 "
     "final. A genuinely EXPIRED token on this path now never renews, and the visitor is told their code "
     "was wrong forever. THE ROW THAT KEEPS TR-T71-33's CLAIM FROM BEING TOO STRONG",
     BOUNDARY, "      final401Operations?.has(`${request.method} ${schemaPath}`) === true\n"
     "      && !response.headers.has('www-authenticate');",
     "      final401Operations?.has(`${request.method} ${schemaPath}`) === true;", "own"),

    # --- ONE FORM, ONE SET OF PRIMITIVES (AC14) ---------------------------------------------------
    # BROKEN ON THE FIRST RUN, AND BROKEN IS NOT A SURVIVOR. The one-edit version left `</>` closing a
    # `<Form>`, so the screen stopped compiling and 1986 tests never ran - the score would have read
    # 40/41 with this criterion simply unmeasured. It is now the two edits a coherent second form needs.
    ("TR-T71-35 the disable fields get a `<Form>` of their own. Behaviourally identical and it puts a "
     "SECOND credential-collecting form spelling in this file, which the L2 budget counts",
     SCREEN,
     ("          <Form onSubmit={offeringDisable ? disable : confirm}>\n            {offeringDisable ? (\n              <>",
      "                />\n              </>\n            ) : ("),
     ("          <Form onSubmit={offeringDisable ? disable : confirm}>\n            {offeringDisable ? (\n              <Form onSubmit={disable}>",
      "                />\n              </Form>\n            ) : ("), "own"),

    ("TR-T71-36 the password is a bare `<input type=\"password\">`, which skips the design system, skips "
     "the label wiring, and puts a credential element into a feature file",
     SCREEN, "                <PasswordField\n                  ref={passwordRef}\n"
     "                  label={t('mfa.disablePasswordLabel')}\n                  value={disablePassword}\n"
     "                  onChange={setDisablePassword}",
     "                <input type=\"password\" ref={passwordRef} value={disablePassword}\n"
     "                  onChange={(event) => setDisablePassword(event.target.value)}", "own"),

    # --- THE PREDECESSOR SCANS (AC11, AC13) -------------------------------------------------------
    ("TR-T71-37 T66's scan forbids `/\\bdisable\\b/i` on the screen again, so this task's implementation "
     "and a sibling suite now contradict each other. AC11 is the only thing that states the union",
     T66SUITE, "      for (const forbidden of [\n        /regenerate/i,\n      ]) {",
     "      for (const forbidden of [\n        /regenerate/i, /\\bdisable\\b/i,\n      ]) {", "own"),

    # KILLED ONLY FROM OUTSIDE ON THE FIRST RUN, and that was the finding: AC11's case counted the suites
    # still carrying the needle and asked for MORE THAN ZERO. This row empties two of three, which leaves
    # the count at 1 and the case green - the kill came from T70's union pin instead. One suite out of
    # three is not a rule. Each of the three is now named individually.
    ("TR-T71-38 every predecessor stops forbidding T72's words, so the NEXT task's endpoint could arrive "
     "on this screen with nothing to say so. The both-directions half of AC11",
     (T66SUITE, T68SUITE),
     ("      for (const forbidden of [\n        /regenerate/i,\n      ]) {",
      "        /regenerate/i, /recovery-codes/,"),
     ("      for (const forbidden of [\n      ]) {", "        /recovery-codes/,"), "own"),

    ("TR-T71-39 T70's `LATER_TASKS` lists T71 again, so the union forbids the three words R12 requires. "
     "An emptied row would read like a rule and permit them everywhere; this row is why AC11 asserts the "
     "row is GONE rather than that it contains nothing",
     T70SUITE, "      {\n        task: 'T72 - regenerate the recovery codes',",
     "      {\n        task: 'T71 - disable needs password and code',\n"
     "        verifies: 'disableMfaRequiresPasswordAndCode',\n"
     "        needles: ['/\\\\bdisable\\\\b/i', '/currentPassword/', '/PasswordField/'],\n"
     "        why: 'R12.',\n      },\n      {\n        task: 'T72 - regenerate the recovery codes',", "own"),

    ("TR-T71-40 `urn:themistra:mfa-already-enrolled` goes back into T68's fixture - the problem type two "
     "suites sent for two tasks and the server has never sent. It survived because nothing read the "
     "`type` on that path; T71 reads this exact response, so the fixture is now load-bearing",
     T68SUITE, "  409, 'https://checky.pro/problems/mfa-already-enrolled', 'MFA is already enrolled');",
     "  409, 'urn:themistra:mfa-already-enrolled', 'MFA already enrolled');", "own"),

    # --- THE INSTRUMENT ITSELF --------------------------------------------------------------------
    ("TR-T71-41 CANARY: the driver's three rendered-assertions are removed, so every negative claim in "
     "this suite - no request, nothing stored, nothing in the URL - passes on an empty screen. A "
     "SURVIVING CANARY MEANS THE WHOLE FILE IS FREE",
     SUITE, "  expect(passwordField(container),\n"
     "    'the password field never rendered, so every claim below would be about an empty screen').not.toBeNull();",
     "", "own"),

    ("TR-T71-42 the header's statement that the 409 is the only enrollment signal this client has is "
     "deleted. Nothing about the screen changes; a reader of the suite is left to assume it proves the "
     "visitor is enrolled, which is the one thing it cannot do",
     SUITE, " *   carries `[\"pwd\"]` and looks unenrolled. **The 409 from `begin` is the only signal this client has**,",
     " *   carries `[\"pwd\"]` and looks unenrolled.", "own"),
# --- THE EIGHT ROWS THE PER-CASE AUDIT ASKED FOR ----------------------------------------------
    # 41/41 killed and the audit still found eight cases no row targeted. Six of them are record or
    # source claims, which is exactly the family the `record-cases-are-measurable` lesson came from: the
    # exemption that said "no production mutant can reach it" hid a stale header for a whole task.

    ("TR-T71-43 THIS SUITE'S OWN 409 fixture drifts back to the string the server never sent, with the "
     "status left alone. Every behavioural case still passes - they branch on 409 - so only the fixture "
     "guard can see it, and without that guard the screen could be built against a fiction",
     SUITE, "    type: 'https://checky.pro/problems/mfa-already-enrolled', title: 'MFA is already enrolled', status: 409,",
     "    type: 'urn:themistra:mfa-already-enrolled', title: 'MFA already enrolled', status: 409,", "own"),

    ("TR-T71-44 the status test is dropped and the offer is unconditional, so an UNENROLLED visitor who "
     "was just handed a provisioning URI is asked for a code to turn off an enrollment they do not have",
     SCREEN, "        if (response.status === 409) {", "        if (true) {", "own"),

    ("TR-T71-45 the success line stops saying what happens next time, leaving 'Two-factor authentication "
     "is off' - which does not tell the visitor whether they can still sign in",
     CATALOGUE, "    disableSuccessMessage: 'Two-factor authentication is off. You will sign in with your password alone.',",
     "    disableSuccessMessage: 'Two-factor authentication is off.',", "own"),

    ("TR-T71-46 the screen writes a credential to session storage, which L16's carve-out excludes twice "
     "over. The behavioural spy and the source scan should BOTH see this one",
     SCREEN, "    removing.current = true;",
     "    removing.current = true;\n    sessionStorage.setItem('mfa-disable-password', disablePassword);",
     "own"),

    ("TR-T71-47 a user-facing sentence is spelled in the screen instead of the catalogue, so no "
     "translation will ever reach it and no copy scan will ever see it",
     SCREEN, "  return (\n    <Screen>",
     "  const aside = 'This will remove your second factor';\n  return (\n    <Screen>\n      {aside}",
     "own"),

    ("TR-T71-48 a hand-written `fetch` appears beside the generated client. L6 exists because a raw fetch "
     "carries no session boundary, no final-401 rule and no generated path type",
     SCREEN, "    removing.current = true;\n    setFailureContext('disable');",
     "    removing.current = true;\n    void fetch('/health');\n    setFailureContext('disable');", "own"),

    ("TR-T71-49 the screen calls T72's regenerate endpoint, which mints a DIFFERENT ten codes behind the "
     "same two credentials. R13 is a later task and this is the call that would silently invalidate the "
     "codes a visitor just saved",
     SCREEN, "      .DELETE('/accounts/me/mfa/totp', {",
     "      .POST('/accounts/me/mfa/recovery-codes', { body: { currentPassword: disablePassword, "
     "code: trimmedCode } }).then(() => undefined);\n    void createAuthApi(tabSessionBoundary(navigate))\n"
     "      .DELETE('/accounts/me/mfa/totp', {", "own"),

    ("TR-T71-50 the L2 credential budget permits TWO forms on this screen, so the gate that keeps a "
     "second credential-collecting form out of this file stops being a gate. Nothing about the screen "
     "changes - which is the point: the BUDGET is the thing being measured",
     BUDGET, "    file: 'features/mfa/MfaEnrollmentScreen.tsx',\n    what: 'a form element',\n    count: 1,",
     "    file: 'features/mfa/MfaEnrollmentScreen.tsx',\n    what: 'a form element',\n    count: 2,", "own"),
# --- PHASE 10: THE TWO ASSERTIONS THAT WERE NOT BEING EXERCISED -------------------------------

    ("TR-T71-51 a `disable` route is added to the real route table, which L14 requires an ADR for - the "
     "route set is listed verbatim in design.md 4c. AC10's scan of `routes.tsx` was a real claim that NO "
     "row reached, so it had never once been made to fail",
     ROUTES, "              if (path === MFA_PATH) return { path, element: <MfaEnrollmentScreen /> };",
     "              if (path === MFA_PATH) return { path, element: <MfaEnrollmentScreen /> };\n"
     "              if (path === 'account/mfa/disable') return { path, "
     "element: <MfaEnrollmentScreen /> };", "own"),

    ("TR-T71-52 an explicit `tabIndex={0}` lands on the password field. Phase 10 measured that a fresh "
     "input returns NULL for the attribute, so the old `not.toBe('-1')` was comparing against a value "
     "never present and could not fail; the claim is now that the attribute is ABSENT, and this row is "
     "what makes that claim falsifiable",
     "frontend/src/app/ui/PasswordField.tsx",
     "      <input\n        ref={ref}\n        id={id}\n        type=\"password\"",
     "      <input\n        tabIndex={0}\n        ref={ref}\n        id={id}\n        type=\"password\"",
     "own"),

    ("TR-T71-53 the FALSE SENTENCE goes back into the L2 table's header - \"the SPA collects a password "
     "exactly once, to create an account, and never to authenticate one\". It was false from task 55 and "
     "nothing could fail over it, because a reason has no behaviour; this row is the whole point of "
     "Phase 9's pin, and without it that pin is the last unexercised claim in the suite",
     BUDGET, " *   - **Interactive login: never.**",
     " * So the SPA collects a password exactly once, to create an account, and never to authenticate one.\n"
     " *   - **Interactive login: never.**", "own"),
]




def as_tuple(value):
    return value if isinstance(value, tuple) else (value,)


def edits_of(path, old, new):
    """One mutant, one or more (path, old, new) triples. A single replacement cannot express a REORDER,
    a move, or - as in TR-T66-6 - a change that must land in two places at once to be coherent."""
    paths, olds, news = as_tuple(path), as_tuple(old), as_tuple(new)
    if len(paths) == 1 and len(olds) > 1:
        paths = paths * len(olds)
    assert len(paths) == len(olds) == len(news), "path/old/new must line up"
    return list(zip(paths, olds, news))


def run(files, verbose=False):
    cmd = ["npx", "-y", "pnpm@12.14.0", "exec", "vitest", "run", *files]
    proc = subprocess.run(cmd, cwd=FRONTEND, capture_output=True, text=True)
    failed = total = None
    pairs = []
    names = []
    for line in (proc.stdout + proc.stderr).splitlines():
        stripped = line.strip()
        if stripped.startswith("Tests "):
            body = stripped[len("Tests "):]
            failed = int(body.split("failed")[0].strip()) if "failed" in body else 0
            if "(" in body:
                total = int(body.split("(")[-1].rstrip(")"))
        # `(?:ts|tsx)` tried `ts` FIRST and nothing anchored the end, so every `.tsx` path was recorded
        # as `.ts` - a file that does not exist. A FAIL line carries the file and the case name together,
        # so they are read from the same line and stay paired.
        match = re.search(r"\bFAIL\b\s+(\S+\.tsx?)\b(.*)$", stripped)
        if match:
            pairs.append((match.group(1), match.group(2).split(" > ")[-1].strip()))
        # NAMES COME FROM `×` LINES ONLY: vitest prints every failing case twice.
        if verbose and stripped.startswith("× "):
            leaf = stripped[2:].split(" > ")[-1]
            names.append(re.sub(r"\s+\d+ms$", "", leaf).strip())
    files_failed = {path for path, _ in pairs}
    return proc.returncode, failed, total, files_failed, names, pairs


def apply(path, old, new):
    for target_path, find, replace in edits_of(path, old, new):
        target = REPO / target_path
        text = target.read_text()
        if text.count(find) != 1:
            return False
        target.write_text(text.replace(find, replace, 1))
    return True


def revert():
    subprocess.run(["git", "checkout", "--", *REVERT_PATHS], cwd=REPO, check=False)
    subprocess.run(["git", "clean", "-fq", "--", *REVERT_PATHS], cwd=REPO, check=False)


def install_signal_reverts():
    """Revert the live mutant when this process is TERMINATED rather than interrupted.

    A default SIGTERM terminates without unwinding, so the per-row `finally` does not run and whichever
    mutant was live stays on disk - production source, modified, in a tree the next `git add` would stage.
    SIGHUP is here for the same reason: a background run outliving its shell. `os._exit` on purpose: the
    tree is already clean by then, and an immediate exit cannot be interrupted again mid-revert.
    """
    def handler(signum, _frame):
        print(f"\n  SIGNAL {signal.Signals(signum).name}: reverting the live mutant before exit.",
              flush=True)
        revert()
        os._exit(128 + signum)

    for sig in (signal.SIGTERM, signal.SIGHUP):
        signal.signal(sig, handler)


def dirty():
    """Uncommitted changes under REVERT_PATHS, as porcelain lines.

    Two things this catches. A LEFTOVER MUTANT from a run killed between the mutation and the revert -
    which has happened, and a leftover from a row with no observable effect would pass every guard and be
    committed by the next `git add`. And UNCOMMITTED TEST EDITS: `main()`'s first act is `revert()`, which
    is `git checkout --` plus `git clean -fq` and DESTROYS uncommitted work under those paths without
    asking. That cost 19 cases in T14 and 5 in T15.
    """
    out = subprocess.run(["git", "status", "--porcelain", "--", *REVERT_PATHS],
                         cwd=REPO, capture_output=True, text=True, check=False)
    return [line for line in out.stdout.splitlines() if line.strip()]


def preflight():
    """Every anchor in its file, exactly once, REPLAYED IN MEMORY so a mid-mutant ambiguity is caught
    before any verdict prints. A 0-match prints BROKEN, and BROKEN is not a survivor, so the run would
    still end `survivors: none` with the score overstated by exactly that many rows."""
    stale = []
    for label, path, old, new, _expect in MUTANTS:
        texts = {}
        for target_path, find, replace in edits_of(path, old, new):
            text = texts.setdefault(target_path, (REPO / target_path).read_text())
            count = text.count(find)
            if count != 1:
                stale.append(f"  {label.split()[0]:<6} {target_path} matches an anchor {count} times, "
                             "expected 1")
                break
            texts[target_path] = text.replace(find, replace, 1)
    if stale:
        print("REFUSING TO RUN: anchors no longer match the source.\n")
        print("\n".join(stale))
        print("\nEach would print BROKEN, which is NOT a survivor, so the run would still end\n"
              "`survivors: none` and the score would be overstated by exactly this many.")
        return False
    return True


def score(label, base):
    """`base` is (failed, total, cases) from the unmutated run.

    A MUTANT THAT STOPS A FILE FROM LOADING IS BROKEN, NOT KILLED: a file that cannot load contributes
    NO tests, so the total drops - the one signal separating "a case caught it" from "nothing ran".
    ATTRIBUTION IS BY CASE NAME, NOT BY FILE, so the other cases in a file with a known failure can still
    be seen killing something."""
    base_failed, base_total, base_cases = base
    code, failed, total, files_failed, names, pairs = run(FILES, verbose=True)
    if failed is None:
        print(f"  BROKEN    no summary     {label}", flush=True)
        return None, True, None, False
    if total is not None and base_total is not None and total < base_total:
        print(f"  BROKEN    {total} of {base_total} ran  {label}  "
              f"-> {base_total - total} tests never ran: a file did not LOAD, so nothing measured it")
        return None, True, None, False
    new = [name for name in names if name not in base_cases]
    if not new:
        print(f"  SURVIVED  -              {label}  ({failed} failed of {total}, exit {code})", flush=True)
        return label, False, None, False
    _, _, _, _, own_names, _ = run(OWN_TESTS, verbose=True)
    own_new = [name for name in own_names if name not in base_cases]
    by_own = bool(own_new)
    own = "own" if by_own else "inherited"
    print(f"  KILLED    {own:<14} {label}  ({failed} failed of {total}, exit {code})", flush=True)
    print(f"            └ in: {sorted({f for f, case in pairs if case not in base_cases})}")
    for name in (own_new if by_own else new):
        print(f"            └ {name}")
    return None, False, new, by_own


def main():
    wanted = sys.argv[1] if len(sys.argv) > 1 else ""
    print(f"REPO = {REPO}\n")
    install_signal_reverts()
    unclean = dirty()
    if unclean:
        print("REFUSING TO RUN: there are uncommitted changes under the paths this harness reverts.\n"
              "  Commit them first - `revert()` is `git checkout --` plus `git clean -fq` and would\n"
              "  destroy them - or, if one of these is a mutant left behind by a killed run, restore it\n"
              "  with `git checkout --` before measuring anything:\n"
              + "\n".join(f"    {line}" for line in unclean))
        return 1
    revert()
    if not preflight():
        return 1

    code, failed, total, files_failed, base_cases, _ = run(FILES, verbose=True)
    print(f"baseline whole suite: {failed} failed of {total}, exit {code}")
    print(f"baseline failing cases (excluded from every attribution below): {base_cases}\n")
    if not files_failed <= KNOWN_ENVIRONMENTAL_FAILURES:
        print("REFUSING TO RUN: a file outside the known environmental set is failing.\n"
              f"  unexpectedly failing: {sorted(files_failed - KNOWN_ENVIRONMENTAL_FAILURES)}")
        return 1
    if failed != EXPECTED_BASELINE_FAILURES:
        print(f"NOTE: baseline is {failed}, not the recorded {EXPECTED_BASELINE_FAILURES}; all are in the\n"
              "known environmental set, so the measured floor is sound.\n")
    base = (failed, total, set(base_cases))

    survivors, broken, outcomes = [], [], {}
    for label, path, old, new, expect in MUTANTS:
        if wanted and wanted not in label:
            continue
        if not apply(path, old, new):
            print(f"  BROKEN    anchor missed  {label}", flush=True)
            outcomes[label.split()[0]] = ("BROKEN", expect)
            broken.append(label)
            revert()
            continue
        # THE REVERT IS IN A `finally`, AND A `finally` IS NOT ENOUGH: a default SIGTERM does not unwind
        # the stack, so it never runs and the live mutant stays on disk. `install_signal_reverts()` closes
        # that; SIGKILL cannot be covered by anything, and `dirty()` covers it on the next run.
        try:
            lost, was_broken, _names, by_own = score(label, base)
        finally:
            revert()
        # A BROKEN ROW IS NOT AN OUTCOME. An earlier copy read `score`'s BROKEN return as "not a survivor,
        # not own" and printed it as KILLED/inherited - the exact sin the guard inside `score` prevents,
        # one level up. The kill COUNT already excluded it; the table credited it.
        outcomes[label.split()[0]] = (
            "BROKEN" if was_broken else ("SURVIVED" if lost else
                                         ("KILLED/own" if by_own else "KILLED/inherited")), expect)
        if lost:
            survivors.append(lost)
        if was_broken:
            broken.append(label)

    kept = [row for row in MUTANTS if not wanted or wanted in row[0]]
    apart = CANARIES | UNFALSIFIABLE
    regressions = [row for row in kept if row[0].split()[0] not in apart]
    lost_labels = [label for label in survivors + broken if label.split()[0] not in apart]

    print(f"\nregressions: {len(regressions) - len(lost_labels)}/{len(regressions)} killed"
          f"{'' if not broken else f'  ({len(broken)} BROKEN, not counted as killed)'}")
    scored_apart = [label.split()[0] for label in survivors if label.split()[0] in apart]
    if CANARIES:
        print(f"canaries:    {sorted(CANARIES)} - scored apart; a SURVIVING canary means the "
              f"instrument is inert: {[k for k in scored_apart if k in CANARIES] or 'none survived'}")
    if UNFALSIFIABLE:
        print(f"unfalsifiable: {sorted(UNFALSIFIABLE)} - no observable effect to detect")
    print(f"survivors:   {[label.split()[0] for label in survivors] or 'none'}")
    print(f"broken:      {broken or 'none'}")

    print("\n--- expectation vs outcome ---")
    disagreed = []
    for key, (outcome, expect) in sorted(outcomes.items()):
        if outcome == "BROKEN":
            flag = "DISAGREES - nothing ran, so this criterion is UNMEASURED"
        elif expect == "survivor":
            # An unknown expectation must never read as agreement: T55 declared a survivor with a string
            # this table did not know and it fell through to "as expected" for a FALSIFIED prediction.
            flag = "as expected" if outcome == "SURVIVED" else f"DISAGREES - predicted survivor, got {outcome}"
        elif expect == "unfalsifiable":
            flag = "as expected" if outcome == "SURVIVED" else "DISAGREES - it has an observable effect"
        elif outcome == "SURVIVED":
            flag = "DISAGREES - nothing detects it"
        elif expect == "inherited" and outcome == "KILLED/own":
            flag = "DISAGREES - this task's own files caught it too (stronger than claimed)"
        elif expect == "own" and outcome == "KILLED/inherited":
            flag = "DISAGREES - killed only OUTSIDE this task's files"
        elif expect in ("own", "inherited"):
            flag = "as expected"
        else:
            raise SystemExit(f"{key}: unknown expectation {expect!r} - the table would have called it "
                             "'as expected' without checking anything")
        if flag != "as expected":
            disagreed.append(key)
        print(f"  {key:<6} expected {expect:<13} got {outcome:<16} {flag}")
    print(f"\ndisagreements: {disagreed or 'none'}")
    return 1 if broken else 0


if __name__ == "__main__":
    sys.exit(main())
