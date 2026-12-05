"""T67 mutation harness - R11 clause 2: confirmation succeeds only with a valid live code.

THIRTY-FIRST COPY of the machinery (OQ-T32-4). Twenty-eight rows: twenty-six regressions, one
unfalsifiable, one canary.

IT REVERTS WITH `git checkout`. COMMIT YOUR TESTS FIRST.
REVERT_PATHS IS `frontend/src` ONLY - no contract and no spec mutation.

WHAT THIS HARNESS IS AIMED AT, AND IT IS NOT THE FORM. The form is the easy half. The task's substance is
that a 401 on ONE operation has two unrelated causes and the client must tell them apart by a header:

  - TR-T67-1 is the whole point of the task done wrong - it drops the header term and leaves an
    OPERATION-KEYED rule, which is the mechanism Kimi's Phase 3 preferred and the freeze rejected. If it
    survives, this suite cannot tell the chosen design from the rejected one and AC4 is decoration.
  - TR-T67-2 inverts that term, making a 401 final only when it IS the resource server - the exact
    opposite, and the one a careless reading of the condition would produce.
  - TR-T67-4 keeps both terms and moves the check BELOW the renewal, so the response is returned
    correctly and the token has already been thrown away. The screen looks right; the tab is dead.
  - TR-T67-8 leaves the declaration in place and stops passing it, which is what proves AC4's
    pin-by-value is not standing in for a behavioural case.

THREE ROWS HAD NOTHING TO KILL WHEN THIS TABLE WAS WRITTEN, and in each case the fix was to the suite:

  - TR-T67-14 (`body: { code }` rather than `{ code: trimmed }`) - the two values differ only when
    surrounding whitespace survived the guard, which no case supplied. AC5 gained a case that pastes
    `'  123456  '` and requires `'123456'` on the wire. The defect it covers is real: a visitor pasting a
    code with a trailing space from a password manager would get a 401 for a code that was live.
  - TR-T67-20 (`aria-describedby` hardcoded to the failure id) - AC10's case was titled "and at nothing
    when there is not" and asserted only the failure half. Extended to assert the negative on a fresh
    render, before the visitor has done anything wrong.
  - TR-T67-24 (`type="number"`) - the source scan catches the attribute, but nothing measured the
    BEHAVIOUR the attribute exists for. AC10's keyboard case now types `'00012345'` and requires it on
    the wire.
    MEASURED AFTERWARDS, AND THE ATTRIBUTION WAS WRONG: that case does NOT kill the row. jsdom's number
    input keeps `00012345` verbatim, so the leading-zero loss - which is real in a browser - is not
    reproducible here. What kills it behaviourally is AC5's pasted-whitespace case and AC11's
    twenty-character non-numeric case, because jsdom DOES reject a non-numeric value on a number input.
    The leading-zero case stays, as the documented reason for `type="text"` and as a guard against a
    future filter, but it is not evidence for this row. Recorded rather than quietly re-attributed.

Finding those three here rather than as survivors afterwards is the only reason the coverage figure means
anything (this project's standing lesson, and the reason Phase 7 precedes Phase 9).

EVERY ANCHOR WAS READ OUT OF ITS TARGET, NOT TYPED, and `preflight()` asserts a single match for each
before any verdict prints - re-run after any later edit to a mutated file, because a 0-match prints
BROKEN and BROKEN is not a survivor.
"""

import os
import re
import signal
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[5]
FRONTEND = REPO / "frontend"

BOUNDARY = "frontend/src/api/sessionBoundary.ts"
CLIENT = "frontend/src/api/client.ts"
FIELD = "frontend/src/app/ui/TotpCodeField.tsx"
SCREEN = "frontend/src/features/mfa/MfaEnrollmentScreen.tsx"
CATALOGUE = "frontend/src/i18n/catalogue.ts"
SUITE = "frontend/src/features/mfa/enrollmentConfirmRequiresLiveCode.test.tsx"
TOKENS = "frontend/src/auth/accessToken.ts"
BARREL = "frontend/src/app/ui/index.ts"
T66SUITE = "frontend/src/features/mfa/enrollmentBeginShowsProvisioningUriAndQr.test.tsx"

REVERT_PATHS = ["frontend/src"]

OWN_TESTS = [
    "src/features/mfa/enrollmentConfirmRequiresLiveCode.test.tsx",
]

CANARIES = {"TR-T67-28"}
UNFALSIFIABLE = {"TR-T67-3"}

FILES = []
KNOWN_ENVIRONMENTAL_FAILURES = set()
EXPECTED_BASELINE_FAILURES = 0  # of 2430

SCAN = SUITE

MUTANTS = [
    # --- THE MECHANISM: api/sessionBoundary.ts -----------------------------------------------------
    ("TR-T67-1 the header term is dropped, leaving an OPERATION-KEYED final 401 - which is exactly "
     "Kimi's Phase 3 Option A and exactly what the freeze rejected. A surviving row here means this "
     "suite cannot distinguish the chosen mechanism from the one that tells a visitor whose token "
     "expired that their live code was rejected, permanently",
     BOUNDARY,
     "      final401Operations?.has(`${request.method} ${schemaPath}`) === true\n"
     "      && !response.headers.has('www-authenticate');",
     "      final401Operations?.has(`${request.method} ${schemaPath}`) === true;", "own"),

    ("TR-T67-2 the header term is INVERTED - a 401 is final only when it IS the resource server "
     "speaking, which is the reading a careless eye gives the condition and is backwards in both "
     "directions at once",
     BOUNDARY, "      && !response.headers.has('www-authenticate');",
     "      && response.headers.has('www-authenticate');", "own"),

    ("TR-T67-3 the final-401 check moves ABOVE the public check. Declared UNFALSIFIABLE: no operation "
     "is in both sets, so no response reaches a different branch. The comment at that line claims the "
     "ORDER matters, and it is honest to record that the claim is about a reader resolving an apparent "
     "contradiction, not about behaviour",
     BOUNDARY,
     # THE REMOVAL COMES FIRST ON PURPOSE. Inserting before removing would leave the anchor matching
     # TWICE, `apply` would return False, and the row would print BROKEN - which is not a survivor, so
     # the run would still end `survivors: none` with the score overstated by one.
     ("        if (isFinal401(request, schemaPath, response)) return response;\n",
      "        if (!entry || response.status !== 401 || isPublic(request, schemaPath)) return response;"),
     ("",
      "        if (isFinal401(request, schemaPath, response)) return response;\n"
      "        if (!entry || response.status !== 401 || isPublic(request, schemaPath)) return response;"),
     "unfalsifiable"),

    ("TR-T67-4 BOTH TERMS KEPT AND THE CHECK MOVED BELOW THE RENEWAL - the response handed back is "
     "correct and the token has already been thrown away. The screen renders the right failure line "
     "over a dead tab, and only a case that reads the TOKEN rather than the route can see it",
     BOUNDARY,
     ("        if (isFinal401(request, schemaPath, response)) return response;\n",
      "        if (!entry.clone) return response;"),
     ("",
      "        if (isFinal401(request, schemaPath, response)) return response;\n"
      "        if (!entry.clone) return response;"), "own"),

    ("TR-T67-5 ANY 401 on a client that was given a final-401 set becomes final, regardless of which "
     "operation answered - so an expired token on `/accounts/me` stops renewing too",
     BOUNDARY, "      final401Operations?.has(`${request.method} ${schemaPath}`) === true",
     "      final401Operations !== undefined", "own"),

    ("TR-T67-6 the operation key drops the METHOD, so nothing in the set can ever match and the whole "
     "parameter is inert while still looking wired up",
     BOUNDARY, "      final401Operations?.has(`${request.method} ${schemaPath}`) === true",
     "      final401Operations?.has(schemaPath) === true", "own"),

    # --- THE DECLARATION: api/client.ts ------------------------------------------------------------
    ("TR-T67-7 the set is empty - the mechanism is built, wired and declares nothing, which is the "
     "shape a half-finished implementation would really have",
     CLIENT, "export const AUTH_FINAL_401_OPERATIONS: ReadonlySet<string> = new Set([\n"
             "  'POST /accounts/me/mfa/totp/confirm',\n"
             "]);",
     "export const AUTH_FINAL_401_OPERATIONS: ReadonlySet<string> = new Set([]);", "own"),

    ("TR-T67-8 the set names the BEGIN path instead of the confirm path - one path segment, and it "
     "makes the confirm 401 sign the visitor out while giving begin a final 401 it must never have",
     CLIENT, "  'POST /accounts/me/mfa/totp/confirm',", "  'POST /accounts/me/mfa/totp',", "own"),

    ("TR-T67-9 THE DECLARATION STAYS AND IS NOT PASSED. This is the row that proves AC4's "
     "pin-by-value is not standing in for a behavioural case: the set still exists, still holds the "
     "right entry, and nothing consults it",
     CLIENT, "  client.use(boundary.middleware(AUTH_PUBLIC_OPERATIONS, AUTH_FINAL_401_OPERATIONS));",
     "  client.use(boundary.middleware(AUTH_PUBLIC_OPERATIONS));", "own"),

    ("TR-T67-10 the confirm operation is declared PUBLIC instead - the lazy fix that gets the "
     "sign-out to stop, and it sends the request with no bearer at all, so the server cannot know "
     "whose enrollment is being confirmed",
     CLIENT, "  'POST /accounts/password-reset',\n]);",
     "  'POST /accounts/password-reset',\n  'POST /accounts/me/mfa/totp/confirm',\n]);", "own"),

    # --- THE SCREEN: one request per action, and the guards ----------------------------------------
    ("TR-T67-11 the in-flight guard is gone - two presses, two requests, and the second answers 409 "
     "from `confirmIfUnconfirmed`, so one action produces a success AND a failure with the failure "
     "arriving last",
     SCREEN, "    if (status === 'confirming') return;\n", "", "own"),

    ("TR-T67-12 the guard watches the wrong state and refuses to submit after a FAILURE - so the "
     "retry R11 presupposes is silently impossible, with no message and no request",
     SCREEN, "    if (status === 'confirming') return;",
     "    if (status === 'failure') return;", "own"),

    ("TR-T67-13 the blank-code guard is gone, so an empty code leaves the browser and the server "
     "answers 400 for something the client could see",
     SCREEN, "    if (trimmed === '') {\n      setFailureContext('confirm');\n"
             "      setStatus('failure');\n      return;\n    }\n", "", "own"),

    ("TR-T67-14 the guard stops trimming, so a whitespace-only code passes it and is sent - the row "
     "that proves AC5's whitespace arms are load-bearing and its empty arm is not enough",
     SCREEN, "    const trimmed = code.trim();", "    const trimmed = code;", "own"),

    ("TR-T67-15 THE TRIMMED VALUE IS INSPECTED AND THE RAW ONE IS SENT. Had nothing to kill when this "
     "table was written; AC5 gained the pasted-whitespace case for it. A visitor pasting a code with a "
     "trailing space gets a 401 for a code that was live",
     SCREEN, "{ body: { code: trimmed }, parseAs: 'stream' }",
     "{ body: { code }, parseAs: 'stream' }", "own"),

    ("TR-T67-16 success and failure are swapped on the confirm reply - the mutant that proves the "
     "success observable is a positive assertion rather than the absence of a failure line",
     SCREEN, "        setStatus(response.ok ? 'confirmed' : 'failure');",
     "        setStatus(response.ok ? 'failure' : 'confirmed');", "own"),

    ("TR-T67-17 `response.ok` becomes a 500 check, so 400, 401, 404 and 409 all read as SUCCESS - and "
     "a visitor is told their authenticator app is set up when no enrollment was confirmed at all",
     SCREEN, "        setStatus(response.ok ? 'confirmed' : 'failure');",
     "        setStatus(response.status !== 500 ? 'confirmed' : 'failure');", "own"),

    ("TR-T67-18 the transport-rejection arm reports SUCCESS - the request never reached the server, "
     "and the visitor is told the enrollment is confirmed. Killed only by AC2's transport case",
     SCREEN, "        setFailureContext('confirm');\n        setStatus('failure');\n      });\n  }",
     "        setFailureContext('confirm');\n        setStatus('confirmed');\n      });\n  }", "own"),

    ("TR-T67-19 the confirm reply stops setting the failure CONTEXT, so a confirm failure renders the "
     "BEGIN step's line - 'We could not start the setup' for a rejected code - and the field is "
     "neither focused nor described",
     SCREEN, "      .then(({ response }) => {\n        setFailureContext('confirm');",
     "      .then(({ response }) => {", "own"),

    ("TR-T67-20 the confirm failure moves focus to the HEADING instead of the field, taking it off the "
     "control the visitor is about to correct - L11's managed focus, inverted",
     SCREEN, "    if (status === 'failure' && failureContext === 'confirm') codeRef.current?.focus();",
     "    if (status === 'failure' && failureContext === 'confirm') headingRef.current?.focus();", "own"),

    ("TR-T67-21 `aria-describedby` is hardcoded to the failure id, so on every render before anything "
     "has gone wrong the field points at an element that is not there. Had nothing to kill when this "
     "table was written; AC10's case asserted only the failure half of its own title",
     SCREEN, "              aria-describedby={confirmFailed ? 'mfa-confirm-failure' : undefined}",
     "              aria-describedby=\"mfa-confirm-failure\"", "own"),

    ("TR-T67-22 the QR, the provisioning URI and the field stay mounted after confirmation - D4, "
     "reverted. The secret is the URI itself, so this leaves a secret on screen with no remaining use",
     SCREEN, "      {status === 'ready' || status === 'confirming' || confirmFailed ? (",
     "      {status === 'ready' || status === 'confirming' || confirmFailed\n"
     "        || status === 'confirmed' ? (", "own"),

    ("TR-T67-23 `parseAs: 'stream'` is dropped, so `openapi-fetch` parses a 200 this call never reads "
     "- and a reply that is not valid JSON lands in the FAILURE arm, telling a visitor their "
     "enrollment failed after the server confirmed it and spent T68's one showing of the codes",
     SCREEN, ", parseAs: 'stream' }", " }", "own"),

    # --- THE PRIMITIVE: app/ui/TotpCodeField.tsx ---------------------------------------------------
    ("TR-T67-24 `type=\"number\"`, which strips leading zeros - `012345` becomes `12345`, a different "
     "code - and adds spinners to a one-time code. Had only a source scan to kill it when this table "
     "was written; AC10's keyboard case now types `00012345` and requires it on the wire",
     FIELD, "        type=\"text\"", "        type=\"number\"", "own"),

    ("TR-T67-25 a `maxLength` of six is added, making the contract's own bound of twenty unreachable "
     "from the UI and silently truncating anything longer",
     FIELD, "        inputMode=\"numeric\"", "        inputMode=\"numeric\"\n        maxLength={6}", "own"),

    ("TR-T67-26 a digits-only filter in `onChange` discards characters the visitor typed before any "
     "handler sees them - the contract declares no `pattern`, so this is the client inventing one",
     FIELD, "        onChange={(event) => onChange(event.target.value)}",
     "        onChange={(event) => onChange(event.target.value.replace(/\\D/g, ''))}", "own"),

    ("TR-T67-27 the label loses its `htmlFor`, so it associates with nothing - the field still looks "
     "labelled to a sighted reader and is anonymous to a screen reader",
     FIELD, "      <label htmlFor={id} className=", "      <label className=", "own"),

    ("TR-T67-30 the spent code is never cleared, so it sits in React state for the tab's life - F1 "
     "from Phase 7, reverted. Killed by a SOURCE SCAN and not by behaviour, because the form unmounts "
     "on success and jsdom can reach neither the field nor the state; that limitation is written into "
     "the case rather than left for a reader to discover",
     SCREEN, "        if (response.ok) setCode('');\n", "", "own"),

    ("TR-T67-31 the code is cleared on EVERY confirm reply, including a rejection - the careless half "
     "of F1's fix, which makes a visitor retype a code whose one wrong digit is still on screen",
     SCREEN, "        if (response.ok) setCode('');", "        setCode('');", "own"),


    # --- PHASE 10: ROWS FOR THE CASES NO ROW TARGETED --------------------------------------------
    # The Phase 7 run scored 29/29 and 0 survivors, and a PER-CASE audit of its own output showed 17 of
    # 43 cases targeted by nothing at all. A kill count answers "did every row die?"; it does not answer
    # "is every case measured?". These rows close that, and writing them found a VACUOUS case (AC3's
    # notice case - see the suite).

    ("TR-T67-32 TWO EDITS AT ONCE, because one cannot reach this: the header term is inverted so the "
     "wrong-code 401 renews, AND `renew()` resolves instead of rejecting. Only then does the boundary "
     "re-send the 401'd request, and the visitor's one mistyped code is submitted and audited TWICE. "
     "AC3's exactly-once case is the only thing in the tree that pins this, and until silent re-auth is "
     "built it is unreachable by any single mutation",
     (BOUNDARY, TOKENS),
     ("      && !response.headers.has('www-authenticate');",
      "    return Promise.reject(new Error(RENEWAL_NOT_BUILT));"),
     ("      && response.headers.has('www-authenticate');",
      "    return Promise.resolve(held ?? 'renewed');"), "own"),

    ("TR-T67-33 the code is written to `sessionStorage` - L16, and the one thing AC8's spies exist for",
     SCREEN, "        if (response.ok) setCode('');",
     "        if (response.ok) setCode('');\n"
     "        globalThis.sessionStorage.setItem('mfa-code', trimmed);", "own"),

    ("TR-T67-34 the QR is fetched from an off-origin image service instead of being encoded locally - "
     "which hands the provisioning URI, and so the TOTP secret, to a third party. L9 forbids exactly "
     "this, and it is the most expensive single line anyone could write on this screen",
     SCREEN, "          <QrSymbol matrix={encodeQr(provisioningUri)} label={t('mfa.qrAccessibleName')} />",
     "          <img alt={t('mfa.qrAccessibleName')}\n"
     "            src={`https://api.qrserver.com/v1/create-qr-code/?data=${provisioningUri}`} />", "own"),

    ("TR-T67-35 the input becomes `readOnly`, so it renders, labels and focuses correctly and cannot be "
     "typed into - a form that looks completely normal and accepts nothing",
     FIELD, "        inputMode=\"numeric\"", "        inputMode=\"numeric\"\n        readOnly", "own"),

    ("TR-T67-36 a sixth catalogue key is declared and never used. The HALF OF SET EQUALITY nothing else "
     "measures: copy that no visitor can ever reach, which is how a renamed key leaves its predecessor "
     "behind",
     CATALOGUE, "    confirmSuccessMessage: 'Your authenticator app is set up.',",
     "    confirmSuccessMessage: 'Your authenticator app is set up.',\n"
     "    confirmHint: 'Open your authenticator app.',", "own"),

    ("TR-T67-37 the screen spells a sentence of its own instead of reading one - the first step of copy "
     "drifting out of the catalogue and out of reach of every translation",
     SCREEN, "        {status === 'confirmed' ? <Text>{t('mfa.confirmSuccessMessage')}</Text> : null}",
     "        {status === 'confirmed' ? <Text>Your authenticator app is set up now.</Text> : null}", "own"),

    ("TR-T67-38 the primitive wraps its two elements in a `div`, so it renders three elements where the "
     "layer's census says two - the shape that quietly turns a field into a layout component",
     FIELD, ("    <>\n      <label htmlFor={id}", "      />\n    </>"),
     ("    <div>\n      <label htmlFor={id}", "      />\n    </div>"), "own"),

    ("TR-T67-39 the primitive accepts a `className`, handing the decision its own header calls rule 2's "
     "prohibition back to every consumer",
     FIELD, "  'aria-describedby'?: string;\n}>", "  'aria-describedby'?: string;\n  className?: string;\n}>", "own"),

    ("TR-T67-40 a password field arrives on this screen - which is T71's (`disableMfaRequiresPasswordAndCode`) "
     "and no part of enrollment. Two edits, because it needs the import as well as the render",
     SCREEN,
     ("  Form, Heading, QrSymbol, Screen, StatusRegion, SubmitButton, Text, TotpCodeField,",
      "            <SubmitButton>{t('mfa.confirmAction')}</SubmitButton>"),
     ("  Form, Heading, PasswordField, QrSymbol, Screen, StatusRegion, SubmitButton, Text, TotpCodeField,",
      "            <PasswordField label={t('mfa.heading')} value={code} onChange={setCode} />\n"
      "            <SubmitButton>{t('mfa.confirmAction')}</SubmitButton>"), "own"),

    ("TR-T67-41 the screen fetches the recovery codes from T72's endpoint - "
     "`regenerateRecoveryCodesShowsOnce` - which both annexes a later task and, because that endpoint "
     "regenerates, would INVALIDATE the ten codes the confirm reply had just minted",
     SCREEN, "        if (response.ok) setCode('');",
     "        if (response.ok) setCode('');\n"
     "        if (response.ok) void createAuthApi(tabSessionBoundary(navigate))\n"
     "          .POST('/accounts/me/mfa/recovery-codes', {});", "own"),

    # --- THE COPY ----------------------------------------------------------------------------------
    ("TR-T67-28 CANARY: the submit control renders the HEADING's words instead of the confirm action's. "
     "A surviving canary means the instrument is inert. REPLACED AFTER THE FIRST RUN: the original "
     "canary edited `mfa.confirmAction` in the catalogue, and this suite compares every rendered string "
     "to `en.mfa.*` BY DESIGN - so a catalogue edit changes both sides of the assertion and is invisible "
     "to it. It was killed, in T66's suite, by the literal 'Submit' appearing in `SubmitButton.tsx`: an "
     "ACCIDENT, and a canary that passes by accident proves nothing about this instrument. This one is "
     "read by AC13's per-state case, which is where a canary belongs",
     SCREEN, "            <SubmitButton>{t('mfa.confirmAction')}</SubmitButton>",
     "            <SubmitButton>{t('mfa.heading')}</SubmitButton>", "own"),

    ("TR-T67-29 the failure line BLAMES THE CODE - 'That code was not accepted' - which is false for "
     "two of the four statuses it covers: 404 means no pending enrollment and 409 means it is already "
     "confirmed, and in neither was the visitor's code the problem. D5, reverted",
     CATALOGUE,
     "    confirmFailureMessage: 'We could not confirm your setup. Check the code in your authenticator app and '\n"
     "      + 'try again, or start the setup again.',",
     "    confirmFailureMessage: 'That code was not accepted. Check your authenticator app and enter the '\n"
     "      + 'current code.',", "own"),
]

# --- COPY SELF-CHECK -------------------------------------------------------------------------------
# The names the machinery needs are asserted HERE, before a single mutant is applied, rather than being
# discovered by a NameError after the baseline has been run. Copy 20 lost two names and found out forty
# minutes into a run; T48 lost `FRONTEND`, T49 lost `os`/`re`/`signal`.
for _required in ("os", "re", "signal", "subprocess", "sys", "Path", "REPO", "FRONTEND", "REVERT_PATHS",
                  "OWN_TESTS", "FILES", "KNOWN_ENVIRONMENTAL_FAILURES", "EXPECTED_BASELINE_FAILURES",
                  "CANARIES", "UNFALSIFIABLE", "MUTANTS", "SCAN",
                  # TASK-SPECIFIC, and the list is per-copy on purpose: keeping last task's vocabulary
                  # would make the check fail on a copy that is CORRECT.
                  "BOUNDARY", "CLIENT", "FIELD", "SCREEN", "CATALOGUE", "SUITE", "T66SUITE",
                  "TOKENS", "BARREL"):
    if _required not in dir():
        raise SystemExit(f"the copy lost `{_required}` - restore it before running anything")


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
        print(f"  BROKEN    no summary     {label}")
        return None, True, None, False
    if total is not None and base_total is not None and total < base_total:
        print(f"  BROKEN    {total} of {base_total} ran  {label}  "
              f"-> {base_total - total} tests never ran: a file did not LOAD, so nothing measured it")
        return None, True, None, False
    new = [name for name in names if name not in base_cases]
    if not new:
        print(f"  SURVIVED  -              {label}  ({failed} failed of {total}, exit {code})")
        return label, False, None, False
    _, _, _, _, own_names, _ = run(OWN_TESTS, verbose=True)
    own_new = [name for name in own_names if name not in base_cases]
    by_own = bool(own_new)
    own = "own" if by_own else "inherited"
    print(f"  KILLED    {own:<14} {label}  ({failed} failed of {total}, exit {code})")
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
            print(f"  BROKEN    anchor missed  {label}")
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
