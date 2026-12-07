"""T72 mutation harness - R13: regenerate the recovery codes, and show the new set exactly once.

THIRTY-SIXTH COPY of the machinery (OQ-T32-4). Machinery below `as_tuple` is byte-identical to T71's.

IT REVERTS WITH `git checkout`. COMMIT YOUR TESTS FIRST.
REVERT_PATHS IS `frontend/src` ONLY - no contract and no spec mutation.

WHAT THIS HARNESS IS AIMED AT. T68 built the one-time display and T70 built the gate; R13 reuses both.
So the rows that matter are not about showing ten codes - they are about a SECOND set arriving over a
first, which no predecessor could have tested:

  - THE OLD SET SURVIVES. Appended instead of replaced, or the array left alone when a reply carries
    none. TR-T72-18 to -21. The visitor sees twenty codes and cannot tell which ten still work.
  - THE GATE AND THE COPY OUTCOME CARRY OVER. The new ten are shown under an acknowledgement given for
    ten DIFFERENT codes, or under a "Copied" that describes a clipboard holding the old ones.
    TR-T72-22 to -24.
  - THE SET ON SCREEN IS INVALIDATED WHILE IT IS BEING READ. The one-per-action guard made a render
    value, raised too early, or never lowered. TR-T72-13 to -15. On this operation a second request is
    worse than a duplicate: it mints a THIRD set, so the codes the visitor is copying stop working.
  - THE 400 IS READ BY STATUS RATHER THAN BY TYPE. TR-T72-28 to -30. Measured on the running stack: a
    wrong password AND a blank code both answer 400, as `current-password-mismatch` and
    `validation-error`. Mapping the status alone tells a visitor their password was wrong in the one case
    where the server never looked at it.
  - THE 404 BECOMES "TRY AGAIN". TR-T72-31. There is no enrollment to mint codes against, so that advice
    can never succeed - and `FU-T71-1` records T71 making this exact mistake on its own 404.
  - THE ENROLLMENT STATE IS REUSED. TR-T72-40 to -43, AND THIS IS THE FAMILY THE TASK WAS HANDED AS A
    DESIGN. Phase 3 §3.3 proposed `setStatus('confirmed')` on success. It would announce "Your
    authenticator app is set up" and head the screen "Set up an authenticator app" after a regeneration,
    and twelve assertions in three predecessor suites reference that copy - so a dozen enrollment claims
    would have begun passing for a regeneration path. AC15 exists for this, and these rows are its teeth.

FOUR ROWS EXIST BECAUSE OF SOMETHING FOUND WHILE BUILDING, not afterwards:

  - TR-T72-32 puts back `response.clone().json()` for the problem document. It is the bug this task hit:
    `openapi-fetch` parses a non-2xx body ITSELF even under `parseAs: 'stream'`, so `bodyUsed` is already
    true and the clone never settles. Four cases sat on the in-flight line waiting for an outcome that
    could not arrive. The row exists so nobody "tidies" the handler back into a hang.
  - TR-T72-16 narrows the affordance to `'offering'` alone, which is what my own plan said and what AC5
    caught: the action becomes available once per page load, so somebody who mistypes the new list as
    they copy it cannot replace it again without signing out.
  - TR-T72-34 moves the heading's condition INSIDE `t()`. Behaviourally identical, and it makes three
    keys invisible to every catalogue-usage scan in this package.
  - TR-T72-48 widens the L2 autofill pattern back to the bare words, which reported T72's problem-type
    comparison as "a password autofill hint" in a case that asserts no production file carries one.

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
CATALOGUE = "frontend/src/i18n/catalogue.ts"
SUITE = "frontend/src/features/mfa/regenerateRecoveryCodesShowsOnce.test.tsx"
T66SUITE = "frontend/src/features/mfa/enrollmentBeginShowsProvisioningUriAndQr.test.tsx"
T67SUITE = "frontend/src/features/mfa/enrollmentConfirmRequiresLiveCode.test.tsx"
T68SUITE = "frontend/src/features/mfa/voluntaryEnrollmentShowsRecoveryCodesExactlyOnce.test.tsx"
T70SUITE = "frontend/src/features/mfa/recoveryCodesRequireAcknowledgement.test.tsx"
T71SUITE = "frontend/src/features/mfa/disableMfaRequiresPasswordAndCode.test.tsx"
BUDGET = "frontend/src/auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx"
CENSUS = "frontend/src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts"
BOUNDARY = "frontend/src/api/sessionBoundary.ts"
ROUTES = "frontend/src/app/routes.tsx"

REVERT_PATHS = ["frontend/src"]

# RE-DERIVED, NOT COPIED. The thirty-third copy arrived with the previous task's suite still named here,
# which credited twenty-three rows to the wrong suite while reading as though the column meant something.
OWN_TESTS = [
    "src/features/mfa/regenerateRecoveryCodesShowsOnce.test.tsx",
]

# TR-T72-50 SURVIVED THE FIRST FIFTY ROWS, which is what a canary is for: it proved every negative
# claim in the suite was free, because nothing checked that the driver still probed what it rendered.
# AC13b now source-pins both drivers, so it dies here rather than nowhere.
CANARIES = {"TR-T72-50", "TR-T72-68"}
UNFALSIFIABLE = set()

FILES = []
KNOWN_ENVIRONMENTAL_FAILURES = set()
EXPECTED_BASELINE_FAILURES = 0  # of 2654

MUTANTS = [
    # --- THE CALL GOES WITHOUT BOTH CREDENTIALS (AC2, R13's "before") -------------------------------
    ("TR-T72-1 the completeness guard is deleted, so submitting an empty form sends an empty credential "
     "pair and lets the SERVER refuse it. The server does refuse - and answers 400 `validation-error`, "
     "which SHARES ITS STATUS with a wrong password, so the screen then has to guess which credential "
     "the visitor got wrong",
     SCREEN, "    if (regeneratePassword === '' || trimmedCode === '') {\n"
     "      setRegenerateRejection('incomplete');\n      setFailureContext('regenerate');\n"
     "      setStatus('failure');\n      return;\n    }\n", "", "own"),

    ("TR-T72-2 `||` becomes `&&`, so only a form missing BOTH values is refused. A password with no code "
     "goes - the likeliest shape of a half-filled form, the password being the first field",
     SCREEN, "    if (regeneratePassword === '' || trimmedCode === '') {",
     "    if (regeneratePassword === '' && trimmedCode === '') {", "own"),

    ("TR-T72-3 the emptiness test reads the UNTRIMMED code, so three spaces count as present and are "
     "sent. Measured: that answers 400 `validation-error`, the ambiguous status this guard exists to "
     "keep unreachable",
     SCREEN, "    if (regeneratePassword === '' || trimmedCode === '') {",
     "    if (regeneratePassword === '' || regenerateCode === '') {", "own"),

    ("TR-T72-4 the PASSWORD is trimmed too, so a password that legitimately begins or ends with a space "
     "is refused locally with a line saying it is missing. The client decides a question that is the "
     "server's alone",
     SCREEN, "    if (regeneratePassword === '' || trimmedCode === '') {",
     "    if (regeneratePassword.trim() === '' || trimmedCode === '') {", "own"),

    ("TR-T72-5 the untrimmed code is SENT after the trimmed one was validated. A pasted code with a "
     "trailing newline passes the guard and is refused by the server",
     SCREEN, "        body: { currentPassword: regeneratePassword, code: trimmedCode },",
     "        body: { currentPassword: regeneratePassword, code: regenerateCode },", "own"),

    ("TR-T72-6 the two credentials are swapped in the body, so the password is sent as the code. Both "
     "fields are strings, so nothing in the types objects and the server answers a refusal that names "
     "the wrong credential",
     SCREEN, "        body: { currentPassword: regeneratePassword, code: trimmedCode },",
     "        body: { currentPassword: trimmedCode, code: regeneratePassword },", "own"),

    ("TR-T72-7 the local refusal reports `password` instead of `incomplete`, so a visitor who left a "
     "field blank is told the password they typed is wrong - a verdict the server never gave",
     SCREEN, "      setRegenerateRejection('incomplete');",
     "      setRegenerateRejection('password');", "own"),

    ("TR-T72-8 the local refusal sets no failure context, so the rejection renders under the DISABLE "
     "form's heading and the regenerate form's own line never appears",
     SCREEN, "      setRegenerateRejection('incomplete');\n      setFailureContext('regenerate');",
     "      setRegenerateRejection('incomplete');\n      setFailureContext('disable');", "own"),

    ("TR-T72-9 the local refusal returns without setting a status, so the screen sits on the regenerate "
     "form having silently discarded the submit. Nothing is announced and nothing was sent",
     SCREEN, "      setFailureContext('regenerate');\n      setStatus('failure');\n      return;",
     "      setFailureContext('regenerate');\n      return;", "own"),

    # --- THE PATH, THE METHOD AND THE SHAPE OF THE REQUEST (AC3) ------------------------------------
    ("TR-T72-10 the call goes to the begin path, so a regeneration tries to enroll an enrolled account "
     "and is answered 409 - which this handler has no arm for, so it reports the unknown failure",
     SCREEN, "      .POST('/accounts/me/mfa/recovery-codes', {",
     "      .POST('/accounts/me/mfa/totp', {", "own"),

    ("TR-T72-11 `parseAs: 'stream'` is dropped from the regenerate call, so `openapi-fetch` parses the "
     "200 itself. The census suite requires the stream on any call that reads its own body, and a 200 "
     "with an unparseable body would reach the failure arm after an irreversible success",
     SCREEN, "      .POST('/accounts/me/mfa/recovery-codes', {\n"
     "        body: { currentPassword: regeneratePassword, code: trimmedCode },\n"
     "        parseAs: 'stream',\n      })",
     "      .POST('/accounts/me/mfa/recovery-codes', {\n"
     "        body: { currentPassword: regeneratePassword, code: trimmedCode },\n      })", "own"),

    ("TR-T72-12 the body is dropped entirely, so the operation is called with no credentials at all",
     SCREEN, "        body: { currentPassword: regeneratePassword, code: trimmedCode },\n"
     "        parseAs: 'stream',", "        parseAs: 'stream',", "own"),

    # --- ONE REQUEST PER ACTION, AND WHY IT MATTERS MORE HERE (AC3) ---------------------------------
    ("TR-T72-13 the guard reads a RENDER VALUE instead of the ref, which is the bug T71 measured. Two "
     "clicks dispatched before React commits the first `setStatus` both pass it, and here the second "
     "request mints a THIRD set - so the ten codes the visitor is copying down stop working silently",
     SCREEN, "    if (regenerating.current) return;",
     "    if (status === 'regenerating') return;", "own"),

    ("TR-T72-14 the ref is raised BEFORE the completeness check, which was T71's own second bug. One "
     "local refusal wedges the form shut for the rest of the screen's life, and the visitor's only "
     "recovery is a reload that signs them out",
     SCREEN, "    const trimmedCode = regenerateCode.trim();",
     "    regenerating.current = true;\n    const trimmedCode = regenerateCode.trim();", "own"),

    ("TR-T72-15 the ref is never lowered on the rejection path, so one refused attempt is the last "
     "attempt: the form stays on screen and accepts nothing",
     SCREEN, "        const problem = error as { type?: string } | undefined;\n"
     "        regenerating.current = false;",
     "        const problem = error as { type?: string } | undefined;", "own"),

    # --- WHERE THE ACTION IS OFFERED (AC1, AC5) -----------------------------------------------------
    ("TR-T72-16 the affordance is narrowed to `'offering'`, which is what the plan said before AC5 "
     "measured it: the action becomes available once per page load, so a visitor who mistypes the new "
     "list as they copy it cannot replace it again without signing out and back in",
     SCREEN, "      {status === 'offering' || status === 'regenerated'",
     "      {status === 'offering'", "own"),

    ("TR-T72-17 the affordance is offered on `'confirmed'` too - the last step of an enrollment wizard, "
     "where the visitor holds a set they have not yet acknowledged. A destructive action beside the gate "
     "asking them to confirm they saved what it destroys",
     SCREEN, "      {status === 'offering' || status === 'regenerated'",
     "      {status === 'offering' || status === 'regenerated' || status === 'confirmed'", "own"),

    # --- THE OLD SET SURVIVES (AC5) -----------------------------------------------------------------
    ("TR-T72-18 the new codes are APPENDED to the old, so twenty are rendered and the visitor cannot "
     "tell which ten still work. Measured: two successive regenerations share 0 of 10 codes, so every "
     "one of the first ten is already dead when this renders them",
     SCREEN, "          setRecoveryCodes(body?.recoveryCodes ?? []);\n          setAcknowledged(false);",
     "          setRecoveryCodes([...recoveryCodes, ...(body?.recoveryCodes ?? [])]);\n"
     "          setAcknowledged(false);", "own"),

    ("TR-T72-19 the assignment is guarded, so a reply carrying no codes leaves the PREVIOUS set on "
     "screen - ten dead codes presented as the new ones, under a success message",
     SCREEN, "          setRecoveryCodes(body?.recoveryCodes ?? []);\n          setAcknowledged(false);",
     "          if (body?.recoveryCodes) setRecoveryCodes(body.recoveryCodes);\n"
     "          setAcknowledged(false);", "own"),

    ("TR-T72-20 the codes are not replaced at all on success, so the old set stays rendered under the "
     "line announcing that it no longer works",
     SCREEN, "          setRecoveryCodes(body?.recoveryCodes ?? []);\n          setAcknowledged(false);",
     "          setAcknowledged(false);", "own"),

    ("TR-T72-21 the shared display is keyed on `'confirmed'` alone, so a successful regeneration renders "
     "no codes whatsoever - the set the server has already committed to is never shown, and it is the "
     "only time it ever could be",
     SCREEN, "  const codesMissing = showingCodes && recoveryCodes.length === 0;",
     "  const codesMissing = status === 'confirmed' && recoveryCodes.length === 0;", "own"),

    # --- THE GATE AND THE COPY OUTCOME CARRY OVER (AC6) ---------------------------------------------
    ("TR-T72-22 the acknowledgement is not reset, so ten NEW secrets are shown under a tick the visitor "
     "gave for ten different ones. R13's \"as in R11\" imports R11's explicit acknowledgement, and an "
     "acknowledgement of something else is not one",
     SCREEN, "          setAcknowledged(false);\n          setCopyOutcome('untried');",
     "          setCopyOutcome('untried');", "own"),

    ("TR-T72-23 the copy outcome is not reset, so \"Copied\" stays on screen describing a clipboard that "
     "holds the OLD ten. The visitor has every reason to believe the new list is saved",
     SCREEN, "          setAcknowledged(false);\n          setCopyOutcome('untried');",
     "          setAcknowledged(false);", "own"),

    ("TR-T72-24 the acknowledgement is set TRUE on a regeneration, so the gate is pre-satisfied and the "
     "visitor is never asked whether they saved the codes that have just replaced theirs",
     SCREEN, "          setAcknowledged(false);", "          setAcknowledged(true);", "own"),

    # --- THE CREDENTIALS LINGER (AC5, AC7) ----------------------------------------------------------
    ("TR-T72-25 the password is left in state after the set has been replaced. No case can SEE it - the "
     "form unmounts - which is exactly why the suite source-pins it and says so",
     SCREEN, "          setRegeneratePassword('');\n          setRegenerateCode('');", "", "own"),

    ("TR-T72-26 the success arm clears the DISABLE credentials instead of its own, so one form's state "
     "leaks into the other's and T71's own clearing pin starts measuring the wrong field",
     SCREEN, "          setRegeneratePassword('');\n          setRegenerateCode('');",
     "          setDisablePassword('');\n          setDisableCode('');", "own"),

    ("TR-T72-27 the credentials are cleared on FAILURE as well, so a visitor refused for a mistyped "
     "digit loses the password they typed correctly and must retype both",
     SCREEN, "        regenerating.current = false;\n        // Nothing reached the server, so no "
     "credential was judged and nothing was replaced.\n        setRegenerateRejection('unknown');",
     "        regenerating.current = false;\n        setRegeneratePassword('');\n"
     "        setRegenerateCode('');\n        setRegenerateRejection('unknown');", "own"),

    # --- THE OUTCOME IS MISREAD (AC8) ---------------------------------------------------------------
    ("TR-T72-28 the 400 is mapped by STATUS rather than by problem type, so a blank or missing code - "
     "measured as 400 `validation-error` - is reported as a wrong password. The screen attributes to the "
     "server a judgement it never made, and sends the visitor to retype a credential that was fine",
     SCREEN, "            problem?.type?.endsWith('/current-password-mismatch') === true "
     "? 'password' : 'unknown');", "            'password');", "own"),

    ("TR-T72-29 the type test is inverted, so the one 400 that IS about the password reports the generic "
     "failure and the ambiguous one blames the password. Both arms wrong, both still 400",
     SCREEN, "            problem?.type?.endsWith('/current-password-mismatch') === true "
     "? 'password' : 'unknown');",
     "            problem?.type?.endsWith('/current-password-mismatch') === true "
     "? 'unknown' : 'password');", "own"),

    ("TR-T72-30 a 401 is reported as a password rejection, so a visitor whose authenticator clock has "
     "drifted is told their password is wrong - measured, the server distinguishes these two",
     SCREEN, "            response.status === 401 ? 'code' : response.status === 404 "
     "? 'not-enrolled' : 'unknown');",
     "            response.status === 401 ? 'password' : response.status === 404 "
     "? 'not-enrolled' : 'unknown');", "own"),

    ("TR-T72-31 the measured 404 falls into the unknown arm, so a visitor with no enrollment is told the "
     "codes could not be replaced and invited to try again - advice that can never succeed, because "
     "there is nothing to mint codes against. `FU-T71-1` records T71 making this exact mistake",
     SCREEN, "            response.status === 401 ? 'code' : response.status === 404 "
     "? 'not-enrolled' : 'unknown');", "            response.status === 401 ? 'code' : 'unknown');",
     "own"),

    ("TR-T72-32 the problem document is read with `response.clone().json()` again - the bug this task "
     "hit. `openapi-fetch` parses a non-2xx body ITSELF even under `parseAs: 'stream'`, so `bodyUsed` is "
     "already true when the handler runs and the clone NEVER SETTLES: the screen sits on the in-flight "
     "line forever and no outcome is ever announced",
     SCREEN, "        const problem = error as { type?: string } | undefined;",
     "        const problem = await response.clone().json().catch(() => undefined) as "
     "{ type?: string } | undefined;", "own"),

    ("TR-T72-33 a transport failure is reported as a success, so a request that never left the tab is "
     "announced as ten replaced codes - and the codes the visitor has, which still work, are presented "
     "as dead",
     SCREEN, "        regenerating.current = false;\n        // Nothing reached the server, so no "
     "credential was judged and nothing was replaced.\n        setRegenerateRejection('unknown');\n"
     "        setStatus('failure');",
     "        regenerating.current = false;\n        setStatus('regenerated');", "own"),

    # --- WHAT THE SCREEN SAYS (AC4, AC10, AC11, AC15) ----------------------------------------------
    ("TR-T72-34 the heading's condition moves INSIDE `t()`. The screen renders exactly the same words, "
     "and all three keys become invisible to every catalogue-usage scan in this package - the shape that "
     "briefly dropped `mfa.confirmAction` from the used set during T71's Phase 6",
     SCREEN, "        {offeringRegenerate || status === 'regenerated'\n"
     "          ? t('mfa.regenerateHeading')\n"
     "          : offeringDisable || status === 'disabled' ? t('mfa.disableHeading') : t('mfa.heading')}",
     "        {t(offeringRegenerate || status === 'regenerated' ? 'mfa.regenerateHeading'\n"
     "          : offeringDisable || status === 'disabled' ? 'mfa.disableHeading' : 'mfa.heading')}",
     "own"),

    ("TR-T72-35 the in-flight line is dropped, so nothing is announced between the submit and the reply "
     "on the one action whose reply replaces a secret",
     SCREEN, "        {status === 'regenerating' ? <Text>{t('mfa.regenerating')}</Text> : null}", "",
     "own"),

    ("TR-T72-36 the success line is dropped, so the new codes appear with nothing announcing that the "
     "old ones have stopped working",
     SCREEN, "        {status === 'regenerated' ? <Text>{t('mfa.regenerateSuccessMessage')}</Text> "
     ": null}", "", "own"),

    ("TR-T72-37 the `not-enrolled` line is replaced by the generic failure line, so the one outcome with "
     "specific advice gets the one sentence that cannot help",
     SCREEN, "          ? <Text id=\"mfa-regenerate-failure\">{t('mfa.regenerateNotEnrolledMessage')}"
     "</Text> : null}",
     "          ? <Text id=\"mfa-regenerate-failure\">{t('mfa.regenerateFailureMessage')}</Text> : null}",
     "own"),

    ("TR-T72-38 the failure lines lose their shared `id`, so both fields' `aria-describedby` point at "
     "nothing and a screen-reader visitor hears a refusal with no reason",
     SCREEN, "          ? <Text id=\"mfa-regenerate-failure\">{t('mfa.regenerateIncompleteMessage')}"
     "</Text> : null}",
     "          ? <Text>{t('mfa.regenerateIncompleteMessage')}</Text> : null}", "own"),

    ("TR-T72-39 `aria-invalid` is put on BOTH fields for any refusal, so the visitor is told the "
     "credential the server accepted is also wrong",
     SCREEN, "                  aria-invalid={regenerateRejection === 'code' && regenerateFailed}",
     "                  aria-invalid={regenerateFailed}", "own"),

    # --- THE ENROLLMENT STATE IS REUSED (AC15) - THE DESIGN THIS TASK WAS HANDED --------------------
    ("TR-T72-40 the success arm sets `'confirmed'`, which is Phase 3 §3.3's design. The screen then "
     "announces \"Your authenticator app is set up\" and heads itself \"Set up an authenticator app\" "
     "after a regeneration - nothing was set up, and the app has been set up for some time. Twelve "
     "assertions in three predecessor suites read that copy as proof of an ENROLLMENT",
     SCREEN, "          setStatus('regenerated');", "          setStatus('confirmed');", "own"),

    ("TR-T72-41 `showingCodes` is widened to any status, so the codes block renders on the enrollment "
     "form and on the disable form - an empty list under every view",
     SCREEN, "  const showingCodes = status === 'confirmed' || status === 'regenerated';",
     "  const showingCodes = true;", "own"),

    ("TR-T72-42 `showingCodes` loses the regenerated arm, so the one render of the new set never happens",
     SCREEN, "  const showingCodes = status === 'confirmed' || status === 'regenerated';",
     "  const showingCodes = status === 'confirmed';", "own"),

    ("TR-T72-43 the enrollment success line is gated on `showingCodes` instead of `'confirmed'`, so a "
     "regeneration announces the enrollment sentence as well as its own. This is the subtle half of "
     "TR-T72-40: the state stays distinct and the copy leaks anyway",
     SCREEN, "        {status === 'confirmed' ? <Text>{t('mfa.confirmSuccessMessage')}</Text> : null}",
     "        {showingCodes ? <Text>{t('mfa.confirmSuccessMessage')}</Text> : null}", "own"),

    # --- FOCUS (AC10) -------------------------------------------------------------------------------
    ("TR-T72-44 the regenerate rejection moves no focus at all, so a visitor correcting a refused "
     "credential has to find the field again",
     SCREEN, "    if (status !== 'failure' || failureContext !== 'regenerate') return;\n"
     "    if (regenerateRejection === 'code') codeRef.current?.focus();\n"
     "    else if (regenerateRejection === 'password' || regenerateRejection === 'incomplete') {\n"
     "      passwordRef.current?.focus();\n    }\n", "", "own"),

    ("TR-T72-45 focus goes to the password when the CODE was refused, so the cursor sits in the field "
     "the server accepted",
     SCREEN, "    if (regenerateRejection === 'code') codeRef.current?.focus();",
     "    if (regenerateRejection === 'code') passwordRef.current?.focus();", "own"),

    ("TR-T72-46 the heading is not focused when the regenerate form opens, so a screen-reader visitor is "
     "left on a control that is no longer rendered - the codes they were reading have left the screen",
     SCREEN, "      || status === 'regenerating' || status === 'regenerated') headingRef.current"
     "?.focus();", "      || status === 'regenerated') headingRef.current?.focus();", "own"),

    # --- THE BOUNDARY AND THE INSTRUMENTS ----------------------------------------------------------
    ("TR-T72-47 the operation leaves `AUTH_FINAL_401_OPERATIONS`, so a mistyped digit renews, re-sends, "
     "takes the second 401 as final and ends the tab's session - mid-way through replacing ten "
     "single-use secrets",
     CLIENT, "  'POST /accounts/me/mfa/recovery-codes',\n", "", "own"),

    ("TR-T72-48 the L2 autofill pattern is widened back to the bare words, so T72's problem-type "
     "comparison is reported as \"a password autofill hint\" - in a case that asserts NO production file "
     "carries one, which is the claim that no screen here asks a password manager to fill a sign-in "
     "credential",
     BUDGET, "  { pattern: /(?<![\\w/-])(?:current-password|new-password)(?!-)/gi, "
     "what: 'a password autofill hint' },",
     "  { pattern: /current-password|new-password/gi, what: 'a password autofill hint' },", "own"),

    ("TR-T72-49 the census row for the regenerate call claims `non-reader`, which is false: the call "
     "reads its own 200. That suite's invariant is about non-readers that fail to stream, so a false "
     "`non-reader` is the direction it calls dangerous",
     CENSUS, "      { file: 'features/mfa/MfaEnrollmentScreen.tsx', method: 'POST', kind: 'reader', "
     "streams: true },\n      { file: 'profile/readAccount.ts',",
     "      { file: 'features/mfa/MfaEnrollmentScreen.tsx', method: 'POST', kind: 'non-reader', "
     "streams: true },\n      { file: 'profile/readAccount.ts',", "own"),

    # --- CANARY ------------------------------------------------------------------------------------
    ("TR-T72-50 CANARY: the driver's rendered assertions are removed, so `arriveEnrolled` returns "
     "whatever the screen happened to render. Every negative claim in the suite becomes free, and a "
     "surviving canary would mean this table measured nothing",
     SUITE, "  expect(affordance(container),\n"
     "    'the regenerate affordance never rendered, so every claim below would be about a screen that "
     "does '\n    + 'not offer the action this task exists to add').not.toBeUndefined();\n", "", "own"),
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

# ---------------------------------------------------------------------------------------------
# THE AUDIT ROWS. They were appended BELOW the `__main__` guard on the first attempt, so the
# 64-row table ran as 50: `main()` had already exited when these statements executed, and the
# preflight that said 64 was a separate import where the whole module ran first. A row that
# never runs is not a survivor either - the summary simply does not mention it.
# ---------------------------------------------------------------------------------------------
MUTANTS += [
    # --- CASES THE FIRST FIFTY LEFT UNTARGETED (the per-case audit, built in from the start) --------
    ("TR-T72-51 AUDIT the fixture's problem type drifts back to a `urn:themistra:` prefix, the shape two "
     "suites sent for two tasks and the server has never sent. T71 found it only because something "
     "finally READ the type - and T72 reads it on the 400, so a drifted fixture would make the one "
     "case that distinguishes the two 400s pass against a document the server cannot produce",
     SUITE, "const WRONG_PASSWORD = problem(400, 'current-password-mismatch', "
     "'Current password is incorrect');",
     "const WRONG_PASSWORD = problem(400, 'urn:themistra:current-password-mismatch', "
     "'Current password is incorrect');", "own"),

    ("TR-T72-52 AUDIT a recovery code is written to `sessionStorage` so it survives the one-time display. The "
     "most direct contradiction of R11 clause 3 available, and T69's sweep is tree-wide - this row is "
     "whether THIS suite notices on the regeneration path",
     SCREEN, "          setRecoveryCodes(body?.recoveryCodes ?? []);",
     "          sessionStorage.setItem('codes', (body?.recoveryCodes ?? []).join(','));\n"
     "          setRecoveryCodes(body?.recoveryCodes ?? []);", "own"),

    ("TR-T72-53 AUDIT the new codes are appended to the URL as a query string, which puts ten single-use "
     "secrets into history, into any referrer and into every proxy log on the way",
     SCREEN, "          setStatus('regenerated');",
     "          window.history.replaceState(null, '', "
     "`?codes=${(body?.recoveryCodes ?? []).join(',')}`);\n          setStatus('regenerated');", "own"),

    ("TR-T72-54 AUDIT `isFinal401` is made unconditional, so an EXPIRED BEARER on this operation stops "
     "renewing: the visitor is told their code was wrong, forever, and no retry can help. This is the "
     "row that keeps TR-T72-47's declaration from being too strong - both halves are load-bearing",
     BOUNDARY, "      final401Operations?.has(`${request.method} ${schemaPath}`) === true\n"
     "      && !response.headers.has('www-authenticate');",
     "      final401Operations?.has(`${request.method} ${schemaPath}`) === true;", "own"),

    ("TR-T72-55 AUDIT the intro sentence is spelled in the screen instead of read from the catalogue. It "
     "renders identically, and it bypasses the copy budgets in two suites and cannot be translated",
     SCREEN, "          {offeringRegenerate ? <Text>{t('mfa.regenerateIntro')}</Text>",
     "          {offeringRegenerate ? <Text>You will get ten new codes. Every code you have now will "
     "stop working, so replace your saved list with the new one.</Text>", "own"),

    ("TR-T72-56 AUDIT a route of its own is added for the regeneration, so R13 becomes a second destination "
     "rather than an action on the screen that already exists - and a route with no session gate of its "
     "own is a route somebody has to remember to gate",
     ROUTES, "              if (path === MFA_PATH) return { path, element: <MfaEnrollmentScreen /> };",
     "              if (path === MFA_PATH) return { path, element: <MfaEnrollmentScreen /> };\n"
     "              if (path === 'account') return { path: 'account/mfa/regenerate', "
     "element: <MfaEnrollmentScreen /> };", "own"),

    # TWO EDITS, BALANCED. The one-edit version opened a `<Form>` and never closed it, so the file did
    # not parse, 2048 tests never ran and the criterion was UNMEASURED while the score read BROKEN -
    # which is not a survivor. `TR-T71-35` taught this exact lesson one task ago.
    ("TR-T72-57 AUDIT a SECOND `<Form>` is spelled for the regenerate fields. Behaviourally it works - and the "
     "L2 credential budget counts SPELLINGS with a case-insensitive pattern, so this screen becomes a "
     "second credential-collecting form that nobody has justified",
     SCREEN,
     ("            {offeringRegenerate ? (\n              <>\n                <PasswordField\n"
      "                  ref={passwordRef}\n"
      "                  label={t('mfa.regeneratePasswordLabel')}",
      "                  aria-describedby={regenerateFailed ? 'mfa-regenerate-failure' : undefined}\n"
      "                />\n              </>\n            ) : offeringDisable ? ("),
     ("            {offeringRegenerate ? (\n              <Form onSubmit={regenerate}>\n"
      "                <PasswordField\n                  ref={passwordRef}\n"
      "                  label={t('mfa.regeneratePasswordLabel')}",
      "                  aria-describedby={regenerateFailed ? 'mfa-regenerate-failure' : undefined}\n"
      "                />\n              </Form>\n            ) : offeringDisable ? ("), "own"),

    ("TR-T72-58 AUDIT the budget's row for this screen is raised to two forms, so the table would absorb "
     "TR-T72-57 silently. A budget that follows the code is not a budget",
     BUDGET, "    file: 'features/mfa/MfaEnrollmentScreen.tsx',\n    what: 'a form element',\n"
     "    count: 1,",
     "    file: 'features/mfa/MfaEnrollmentScreen.tsx',\n    what: 'a form element',\n    count: 2,",
     "own"),

    ("TR-T72-59 AUDIT T66's scope scan gets `/regenerate/i` back, so a predecessor forbids the word the "
     "specification requires on this screen. The union is what holds, so ONE list of three is enough to "
     "re-impose the rule - `FU-T68-2`, measured by T70",
     T66SUITE, "      for (const forbidden of [] as RegExp[]) {\n        expect(code, 'the screen "
     "reaches into a later task in the MFA sequence').not.toMatch(forbidden);",
     "      for (const forbidden of [/regenerate/i] as RegExp[]) {\n        expect(code, 'the screen "
     "reaches into a later task in the MFA sequence').not.toMatch(forbidden);", "own"),

    ("TR-T72-60 AUDIT T70's positive replacement claim is deleted, so its scope scan forbids nothing AND "
     "claims nothing - an emptied rule that still reads like one. This is the state T70's own union pin "
     "was written to prevent, reached from the other direction",
     T70SUITE, "      expect([...new Set([...code.matchAll(/'(\\/accounts\\/me\\/mfa[^']*)'/g)]"
     ".map((m) => m[1]!))].sort(),\n        'the screen names a set of MFA paths this table does not "
     "recognise, so the MFA sequence is not '\n        + 'the four operations this task believes it to "
     "be').toEqual([\n        '/accounts/me/mfa/recovery-codes',\n        '/accounts/me/mfa/totp',\n"
     "        '/accounts/me/mfa/totp/confirm',\n      ]);\n", "", "own"),

    ("TR-T72-61 AUDIT the header's `0 of 10` measurement is removed, so the disjointness the whole replacement "
     "claim rests on is no longer recorded anywhere a reader will find it. A measurement nobody writes "
     "down is a measurement the next task will guess at",
     SUITE, " * | the same again | `200`, and the two sets overlapped in **0 of 10** codes |\n", "",
     "own"),

    ("TR-T72-62 AUDIT the header stops recording that the 400 is AMBIGUOUS, which is the single measurement "
     "that justifies reading a problem type here when T71 reads a status. Without it the asymmetry "
     "between the two screens looks like inconsistency",
     SUITE, " * **THE 400 IS AMBIGUOUS, AND THAT IS WHY THIS SCREEN READS A PROBLEM TYPE WHERE T71 READ "
     "A STATUS.** A",
     " * **THE 400 IS READ BY TYPE HERE.** A", "own"),

    ("TR-T72-63 AUDIT the catalogue's `not-enrolled` line is reworded to invite a retry, which is exactly the "
     "copy T71 shipped on its own 404 (`FU-T71-1`). The words render, the budget is satisfied, and the "
     "advice cannot work",
     CATALOGUE, "    regenerateNotEnrolledMessage: 'Two-factor authentication is not switched on for "
     "this account, so '\n      + 'there are no recovery codes to replace. Set up an authenticator app "
     "first.',",
     "    regenerateNotEnrolledMessage: 'Your recovery codes could not be replaced. Please try again.',",
     "own"),
]

MUTANTS += [
    ("TR-T72-64 AUDIT the credentials are cleared on the SERVER-refusal path - the fulfilled handler, "
     "which is different code from the rejection handler TR-T72-27 targets. A visitor refused for a "
     "stale digit loses the password they typed correctly",
     SCREEN, "? 'not-enrolled' : 'unknown');\n        }\n        setStatus('failure');",
     "? 'not-enrolled' : 'unknown');\n        }\n        setRegeneratePassword('');\n"
     "        setRegenerateCode('');\n        setStatus('failure');", "own"),
]


# ---------------------------------------------------------------------------------------------------------
# THE FOUR ROWS THE PER-CASE AUDIT DEMANDED. Pass 4 killed 64 of 64 with no survivors, no broken rows and
# no disagreements - and the audit then showed FOUR of the suite's sixty cases had never killed anything.
# A clean scoreboard cannot answer "is every case measured?", which is the only question that finds a
# vacuous case. Tagged GAP so they can be run on their own.
# ---------------------------------------------------------------------------------------------------------
MUTANTS += [
    ("TR-T72-65 GAP the affordance is deleted outright, so an enrolled visitor is never offered the "
     "action at all and R13 is unreachable from the application. AC1's first case asserted it renders on "
     "the enrolled view and nothing had ever made that false",
     SCREEN, "      {status === 'offering' || status === 'regenerated'\n        ? (\n"
     "          <ActionButton onClick={() => {\n            setRegenerateRejection('unknown');\n"
     "            setFailureContext('regenerate');\n            setStatus('regenerating');\n"
     "          }}\n          >\n            {t('mfa.regenerateAction')}\n          </ActionButton>\n"
     "        )\n        : null}\n", "", "own"),

    ("TR-T72-66 GAP the affordance is offered on the ENROLLMENT states too, so a visitor who has not "
     "finished setting up an authenticator is invited to replace codes that do not exist yet. The call "
     "would answer 404, and the offer is the bug rather than the answer",
     SCREEN, "      {status === 'offering' || status === 'regenerated'",
     "      {status === 'offering' || status === 'regenerated' || status === 'ready'", "own"),

    ("TR-T72-67 GAP the affordance stays on screen while its own form is open, so a second click resets "
     "the credentials the visitor has already typed - and the control that does it sits directly above "
     "the fields it clears",
     SCREEN, "      {status === 'offering' || status === 'regenerated'",
     "      {status === 'offering' || status === 'regenerated' || offeringRegenerate", "own"),

    ("TR-T72-68 GAP SECOND CANARY: the form driver's three probes are removed, so `openRegenerateForm` "
     "returns whether or not the form opened. Every AC2 refusal would then be measured against a screen "
     "with no fields - and 'no request left' is trivially true of one",
     SUITE, "  expect(passwordField(container),\n"
     "    'the regenerate form has no password field, so AC2 would measure nothing').not.toBeNull();\n"
     "  expect(codeField(container),\n"
     "    'the regenerate form has no code field, so AC2 would measure nothing').not.toBeNull();\n"
     "  expect(submitControl(container),\n"
     "    'there is no way to submit the regenerate form').not.toBeNull();\n", "", "own"),
]

# ---------------------------------------------------------------------------------------------------------
# THE ROW PHASE 9 DEMANDED. Kimi's Phase 8 §4.1 reported AC10's success tail as a leaked mount - hygiene
# only. Reading it showed the assertion was also true BEFORE the click: the form's own opening focuses the
# heading and jsdom moves focus on neither typing nor `.click()`. Measured before the fix: this mutant
# passed 60 of 60. Tagged PH9 so it runs on its own.
# ---------------------------------------------------------------------------------------------------------
MUTANTS += [
    ("TR-T72-69 PH9 the heading is not focused when regeneration SUCCEEDS, so focus is left on the submit "
     "control the success view no longer renders and a screen-reader visitor is never told the new codes "
     "have arrived above them",
     SCREEN, "      || status === 'regenerating' || status === 'regenerated') headingRef.current"
     "?.focus();", "      || status === 'regenerating') headingRef.current?.focus();", "own"),
]

# ---------------------------------------------------------------------------------------------------------
# THE ROWS PHASE 10 DEMANDED. AC12's needle parser was `\[[^\]]*\]`, which stops at the FIRST `]` - and the
# lists it reads are lists of regexes. Measured before the fix: 70 passed 107 of 107 across this suite and
# T67's own. Tagged PH10.
# ---------------------------------------------------------------------------------------------------------
MUTANTS += [
    ("TR-T72-70 PH10 a predecessor forbids `regenerate` again, written after a regex that spells `]`, so "
     "R13's own word is refused by a sibling and the old parser read the list as ending before it",
     T67SUITE, '/\\[^0-9\\]/,\n        /type="number"/]',
     '/\\[^0-9\\]/,\n        /type="number"/, /regenerate/i]', "own"),

    ("TR-T72-71 PH10 the needle parser goes back to stopping at the first `]`, so every needle after a "
     "regex character class is invisible to AC12",
     SUITE, r"[...code.matchAll(/^\s*for \(const forbidden of (\[[\s\S]*?\])(?:\s*as RegExp\[\])?\)\s*\{/gm)]",
     r"[...code.matchAll(/for \(const forbidden of (\[[^\]]*\])/g)]", "own"),

    ("TR-T72-72 PH10 the needle parser loses its line anchor, so T70's STRING spelling of the loop header "
     "is read as a list and the scan runs on to whatever `]) {` comes next",
     SUITE, r"[...code.matchAll(/^\s*for \(const forbidden of",
     r"[...code.matchAll(/for \(const forbidden of", "own"),
]

if __name__ == "__main__":
    sys.exit(main())
