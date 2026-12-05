"""T68 mutation harness - R11 clause 3: the recovery codes are shown exactly once.

THIRTY-SECOND COPY of the machinery (OQ-T32-4).

IT REVERTS WITH `git checkout`. COMMIT YOUR TESTS FIRST.
REVERT_PATHS IS `frontend/src` ONLY - no contract and no spec mutation.

WHAT THIS HARNESS IS AIMED AT. "Exactly once" has two halves that pull against each other, and a suite
that only guards one of them looks complete:

  - NOT TWICE is the half everybody instruments. TR-T68-9 and TR-T68-10 are it.
  - NOT ZERO TIMES is the half that costs a visitor their account, and it is the harder one, because every
    instinct about handling a secret - clear it, unmount it, refuse to re-render it - pushes that way.
    TR-T68-1 through TR-T68-8 are it, and TR-T68-4 is the sharpest: it reverts the parse fix, which is
    Phase 4's and Phase 5's OWN frozen decision, and which measurement proved reports a failed enrollment
    after an irreversible success.

FOUR ROWS EXIST BECAUSE SOMETHING WAS FOUND WHILE WRITING THE TABLE, not afterwards:

  - TR-T68-4 (let `openapi-fetch` parse) is the implementation this task froze and planned. The named
    suite caught it in Phase 6 - a 200 carrying `not json at all` rendered the confirm FAILURE line - and
    the row exists so the fix cannot be undone by a later reader who finds the clone ugly.
  - TR-T68-13 (`key={index}`) had nothing to kill until AC12 gained the keying case: nothing in the tree
    cared how a list item was keyed, and an index key makes two renders of different sets share nodes.
  - TR-T68-20 (`font-mono` dropped) had nothing BEHAVIOURAL to kill - the utility table is a source scan,
    so it dies there - which is why AC9's third case asserts the rendered `className`. The reason is not
    cosmetic: base64url contains `l`, `I`, `1`, `O` and `0`.
  - TR-T68-7 (codes NOT reset on failure) had nothing to kill until AC3's failure matrix was built out
    from one status to five, because the stale array only shows after a success followed by a failure.

EVERY ANCHOR WAS READ OUT OF ITS TARGET WITH grep, NOT TYPED (this project's standing lesson), and
`preflight()` asserts a single match for each before any verdict prints. A 0-match prints BROKEN, and
BROKEN IS NOT A SURVIVOR - the run would still end `survivors: none` with the score overstated.

AND THE PER-CASE AUDIT IS BUILT IN FROM THE START, not added in Phase 10. T67 ended Phase 7 at 27/27 with
no survivors while SEVENTEEN of its 43 cases were targeted by no row at all; closing that gap in Phase 10
found three cases that passed for the wrong reason. A kill count answers "did every row die?". It does not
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
LIST = "frontend/src/app/ui/RecoveryCodeList.tsx"
CATALOGUE = "frontend/src/i18n/catalogue.ts"
BARREL = "frontend/src/app/ui/index.ts"
SUITE = "frontend/src/features/mfa/voluntaryEnrollmentShowsRecoveryCodesExactlyOnce.test.tsx"
T66SUITE = "frontend/src/features/mfa/enrollmentBeginShowsProvisioningUriAndQr.test.tsx"
T67SUITE = "frontend/src/features/mfa/enrollmentConfirmRequiresLiveCode.test.tsx"
CENSUS = "frontend/src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts"

REVERT_PATHS = ["frontend/src"]

OWN_TESTS = [
    "src/features/mfa/voluntaryEnrollmentShowsRecoveryCodesExactlyOnce.test.tsx",
]

CANARIES = {"TR-T68-24"}
UNFALSIFIABLE = set()

FILES = []
KNOWN_ENVIRONMENTAL_FAILURES = set()
EXPECTED_BASELINE_FAILURES = 0  # of 2476

SCAN = SUITE

MUTANTS = [
    # --- NOT ZERO TIMES: the codes must actually reach the screen -----------------------------------
    ("TR-T68-1 the codes are never stored, so the state stays empty and the visitor is told their "
     "enrollment worked and shown nothing. THE WHOLE TASK, SILENTLY ABSENT - and the success line still "
     "renders, so a suite asserting only that confirmation succeeded would not notice",
     SCREEN, "        setRecoveryCodes(body?.recoveryCodes ?? []);",
     "        setRecoveryCodes([]);", "own"),

    ("TR-T68-2 only the FIRST code is kept. Nine of ten recovery codes silently lost - the visitor saves "
     "what they are shown, and finds out nine are missing the day they need the second one",
     SCREEN, "        setRecoveryCodes(body?.recoveryCodes ?? []);",
     "        setRecoveryCodes(body?.recoveryCodes?.slice(0, 1) ?? []);", "own"),

    ("TR-T68-3 the client asserts the count: anything other than ten is discarded. The contract declares "
     "no `minItems` and no `maxItems`, so this is the client inventing a promise - and it turns a server "
     "that sends eight into a visitor who gets none",
     SCREEN, "        setRecoveryCodes(body?.recoveryCodes ?? []);",
     "        setRecoveryCodes(body?.recoveryCodes?.length === 10 ? body.recoveryCodes : []);", "own"),

    ("TR-T68-4 THE PARSE FIX IS REVERTED - `openapi-fetch` parses the body, which is what Phase 4 froze "
     "and Phase 5 planned, and what the named suite caught in Phase 6. An unparseable 200 then REJECTS, "
     "so the screen reports a failed enrollment after `confirmIfUnconfirmed` has irreversibly succeeded; "
     "the visitor retries into a 409 and never sees a code. If this survives, the fix is undoable by any "
     "later reader who finds the clone ugly",
     SCREEN,
     ("      .POST('/accounts/me/mfa/totp/confirm', { body: { code: trimmed }, parseAs: 'stream' })\n"
      "      .then(async ({ response }) => {\n"
      "        const body = response.ok\n"
      "          ? await response.clone().json().catch(() => undefined) as "
      "{ recoveryCodes?: string[] } | undefined\n"
      "          : undefined;",),
     ("      .POST('/accounts/me/mfa/totp/confirm', { body: { code: trimmed } })\n"
      "      .then(async ({ response, data }) => {\n"
      "        const body = data;",), "own"),

    ("TR-T68-5 the empty-codes branch reports a FAILURE instead of a success-with-nothing-to-show. The "
     "server confirmed the enrollment; telling the visitor it failed is false AND sends them into a retry "
     "that answers 409, which they will read as a second failure",
     SCREEN, "        setStatus(response.ok ? 'confirmed' : 'failure');",
     "        setStatus(response.ok && (body?.recoveryCodes?.length ?? 0) > 0 ? 'confirmed' : 'failure');",
     "own"),

    ("TR-T68-6 `codesMissing` loses its status term, so it is true before any confirmation has happened. "
     "The missing-codes line is then the screen's resting state",
     SCREEN, "  const codesMissing = status === 'confirmed' && recoveryCodes.length === 0;",
     "  const codesMissing = recoveryCodes.length === 0;", "own"),

    # PHASE 8 GAVE THIS ROW A REAL WITNESS BY GETTING IT WRONG. Kimi's I14 credited "the source pin for
    # `setRecoveryCodes(body?.recoveryCodes ?? [])`" as this row's protection; no such pin existed anywhere
    # in the tree. One does now, so the expectation is `own` rather than `inherited` and the paragraph
    # below records what the kill used to be worth.
    #
    # ITS KILL USED TO MEASURE NOTHING, AND WAS RECORDED RATHER THAN BANKED AS A WIN. The two
    # cases that fail are `loginChallenge`'s permitted-HIT-COUNT scans, which move because the mutated
    # source spells `recoveryCodes` a different number of times - a source-accounting kill for a
    # behavioural claim, which is exactly this project's "a killed mutant can measure nothing".
    #
    # NO BEHAVIOURAL CASE CAN EXIST WHILE D7 HOLDS. Keeping a stale array across a failure needs a SUCCESS
    # followed by a FAILURE, and D7 unmounts the form the moment the status is `confirmed`, so there is no
    # second submit to fail. What actually holds the claim is TR-T68-8: while the list renders only in
    # `confirmed`, a stale array has nowhere to appear. Declaring this row unfalsifiable was tried and is
    # wrong - a test really does fail - so it stays `inherited` with the kill's worthlessness written down.
    ("TR-T68-7 the codes are NOT reset on a failure, so a stale array survives into the next state - "
     "unreachable while D7 unmounts the form on success, and recorded as the alarm for a task that "
     "relaxes D7",
     SCREEN, "        setRecoveryCodes(body?.recoveryCodes ?? []);",
     "        if (body?.recoveryCodes) setRecoveryCodes(body.recoveryCodes);", "own"),

    ("TR-T68-8 the list renders in EVERY state, not only `confirmed`. Harmless-looking - the array is "
     "empty until a 200 - but it puts a `<ul>` announcing 'list, 0 items' on the screen from the first "
     "paint, and it is the guard that stops a later state from showing a stale array",
     SCREEN, "      {status === 'confirmed' ? (", "      {true ? (", "own"),

    # --- NOT TWICE ----------------------------------------------------------------------------------
    ("TR-T68-9 the codes are written to sessionStorage and read back on mount, which is the obvious way "
     "to be helpful and is exactly what `agents.md:58` and L16 forbid: the one showing becomes every "
     "showing, on a shared machine, for as long as the tab lives",
     SCREEN,
     ("  const [recoveryCodes, setRecoveryCodes] = useState<readonly string[]>([]);",
      "        setRecoveryCodes(body?.recoveryCodes ?? []);"),
     ("  const [recoveryCodes, setRecoveryCodes] = useState<readonly string[]>(\n"
      "    JSON.parse(sessionStorage.getItem('recoveryCodes') ?? '[]') as readonly string[],\n"
      "  );",
      "        setRecoveryCodes(body?.recoveryCodes ?? []);\n"
      "        sessionStorage.setItem('recoveryCodes', JSON.stringify(body?.recoveryCodes ?? []));"),
     "own"),

    ("TR-T68-10 the codes are logged, which `agents.md:82` names outright. Nothing a visitor sees "
     "changes; the secret is in every developer console and every log-reading extension for the session",
     SCREEN, "        setRecoveryCodes(body?.recoveryCodes ?? []);",
     "        console.warn('codes', body?.recoveryCodes);\n"
     "        setRecoveryCodes(body?.recoveryCodes ?? []);", "own"),

    ("TR-T68-11 a second request fetches the codes again after confirmation - the shape a 'show them "
     "again' feature would take, which the server cannot serve (it kept only SHA-256 hashes) and which "
     "T72 owns in a form that mints DIFFERENT codes",
     SCREEN, "        if (response.ok) setCode('');",
     "        if (response.ok) void fetch('/accounts/me/mfa/recovery-codes');\n"
     "        if (response.ok) setCode('');", "own"),

    # --- THE PRIMITIVE ------------------------------------------------------------------------------
    ("TR-T68-12 the list renders `<p>` per code instead of `<li>`, losing the only thing that tells a "
     "screen-reader user how many codes there are and when the set ends. IT LOOKS IDENTICAL on screen, "
     "which is the entire reason this primitive exists",
     LIST, "        <li key={code} className=\"break-all font-mono\">{code}</li>",
     "        <p key={code} className=\"break-all font-mono\">{code}</p>", "own"),

    ("TR-T68-13 items are keyed by index rather than by the code, so two renders of different sets share "
     "DOM nodes. Nothing in the tree cared how a list item was keyed until AC12 gained its case",
     LIST, "      {codes.map((code) => (\n        <li key={code}",
     "      {codes.map((code, index) => (\n        <li key={index}", "own"),

    ("TR-T68-14 the accessible name is dropped, so the list announces as an unnamed list among the "
     "screen's other content",
     LIST, "      aria-label={label}\n", "", "own"),

    ("TR-T68-15 `aria-describedby` is accepted and then not forwarded, so the warning is rendered, "
     "referenced by nothing, and never announced to anyone who reaches the list directly. THE PROP STILL "
     "EXISTS, so a source scan for it passes",
     LIST, "      aria-describedby={describedBy}\n", "", "own"),

    ("TR-T68-16 the screen points `aria-describedby` at an id nothing renders - the single most common way "
     "this attribute is wrong in practice, and completely invisible without resolving the id",
     SCREEN, "                aria-describedby=\"mfa-recovery-warning\"",
     "                aria-describedby=\"mfa-recovery-codes-warning\"", "own"),

    ("TR-T68-17 the warning is not rendered at all. The codes still appear, the enrollment still "
     "succeeds, and nothing tells the visitor this is the only time they will see them - which is the one "
     "sentence that makes the feature safe",
     SCREEN, "              <Text id=\"mfa-recovery-warning\">{t('mfa.recoveryCodesWarning')}</Text>\n",
     "", "own"),

    ("TR-T68-18 the warning moves BELOW the list, so a visitor reading in order meets 430 characters of "
     "opaque text before being told what it is for",
     SCREEN,
     ("              <Text id=\"mfa-recovery-warning\">{t('mfa.recoveryCodesWarning')}</Text>\n"
      "              <RecoveryCodeList\n"
      "                codes={recoveryCodes}\n"
      "                label={t('mfa.recoveryCodesAccessibleName')}\n"
      "                aria-describedby=\"mfa-recovery-warning\"\n"
      "              />",),
     ("              <RecoveryCodeList\n"
      "                codes={recoveryCodes}\n"
      "                label={t('mfa.recoveryCodesAccessibleName')}\n"
      "                aria-describedby=\"mfa-recovery-warning\"\n"
      "              />\n"
      "              <Text id=\"mfa-recovery-warning\">{t('mfa.recoveryCodesWarning')}</Text>",), "own"),

    ("TR-T68-19 the primitive accepts a `className` from its caller, which rule 2 of the design-system "
     "layer forbids - and here it would let a consumer restyle secret material into something unreadable",
     LIST, "  codes: readonly string[];", "  codes: readonly string[];\n  className?: string;", "own"),

    ("TR-T68-20 `font-mono` is dropped. Base64url contains `l`, `I`, `1`, `O` and `0`; in a proportional "
     "face they are indistinguishable, so a visitor transcribing a code has no way to tell which "
     "character they got wrong - and finds out months later, locked out, with no way to ask again",
     LIST, "className=\"break-all font-mono\"", "className=\"break-all\"", "own"),

    ("TR-T68-21 `break-all` is dropped, so 43 unbroken characters overflow a narrow viewport "
     "horizontally. Invisible on every desktop",
     LIST, "className=\"break-all font-mono\"", "className=\"font-mono\"", "own"),

    # --- COPY AND SCOPE ----------------------------------------------------------------------------
    ("TR-T68-22 the warning's words are spelled in the screen instead of read from the catalogue - the "
     "real shape copy drift takes, as JSX text rather than a quoted string, which is the gap T67's Phase "
     "10 found in its own version of this scan",
     SCREEN, "{t('mfa.recoveryCodesWarning')}",
     "Save these now. This is the only time they are shown, and each one works once.", "own"),

    ("TR-T68-23 the warning promises a remedy that does not exist. The server kept only SHA-256 hashes "
     "and T72's regenerate mints a DIFFERENT set behind a password and a live code, so this sentence is "
     "false and it is false in the direction that makes a visitor not bother saving them",
     CATALOGUE,
     "    recoveryCodesWarning: 'Save these now. This is the only time they are shown, and each one "
     "works once.',",
     "    recoveryCodesWarning: 'Save these somewhere safe. You can always view them again later.',",
     "own"),

    # --- THE CANARY --------------------------------------------------------------------------------
    ("TR-T68-24 CANARY. The heading renders the warning's words, so two different sentences appear as "
     "one. Nothing about the codes changes, so the behavioural cases all pass; this dies only if a case "
     "reads the rendered copy per key. The canary is DELIBERATELY NOT a catalogue edit: T67's was, and "
     "because its suite compares rendered strings to `en.mfa.*` by design, the edit changed BOTH sides of "
     "the assertion and the canary passed by accident",
     SCREEN, "<Text>{t('mfa.recoveryCodesHeading')}</Text>",
     "<Text>{t('mfa.recoveryCodesWarning')}</Text>", "own"),

    # --- THE INSTRUMENTS THIS TASK GREW ------------------------------------------------------------
    ("TR-T68-25 the census row claims the confirm call is a NON-reader while it reads the body. The row "
     "is the documentation a later task trusts, and this task already found the reader heuristic blind to "
     "exactly this shape",
     CENSUS, "method: 'POST', kind: 'reader', streams: true },",
     "method: 'POST', kind: 'non-reader', streams: true },", "inherited"),

    ("TR-T68-26 the barrel stops exporting the primitive, so the screen would have to reach into "
     "`app/ui/RecoveryCodeList` directly - the first step back to a feature that imports past the layer's "
     "front door",
     BARREL, "export { RecoveryCodeList } from './RecoveryCodeList';\n", "", "inherited"),

    ("TR-T68-27 T66's suite stops forbidding `/regenerate/i` in the shared screen. THREE CONSECUTIVE "
     "TASKS have now narrowed that one scan, and this row asks whether a fourth could empty it without "
     "anything noticing",
     T66SUITE, "        /acknowledge/i, /\\bdisable\\b/i, /regenerate/i,\n",
     "        /acknowledge/i, /\\bdisable\\b/i,\n", "own"),

    ("TR-T68-28 the fixtures become short, speakable placeholders - the way a test fixture naturally "
     "drifts. 43 characters of base64url with the confusable set in it is what several cases depend on, "
     "and nothing would say so if the fixture guard were not asserted",
     SUITE, "  `ZQXJ${i}lI1O0_-${'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMN'}`.slice(0, 43));",
     "  `CODE-${i}`);", "own"),
    # --- FOUR ROWS THE PER-CASE AUDIT DEMANDED ----------------------------------------------------
    # The run before these was 27/27 with no survivors and FIVE of 37 cases targeted by no row. A kill
    # count cannot see that; only asking "which row measures THIS case?" can. The fifth is argued as an
    # exemption in the Phase 7 notes rather than given a row it cannot have.
    ("TR-T68-29 the confirm is RE-SENT on success - the shape a 'make sure it went through' instinct "
     "takes, and it spends the one-shot transition twice: the replay answers 409, and a screen that "
     "reported the second answer would tell a visitor their enrollment failed while showing their codes",
     SCREEN, "        if (response.ok) setCode('');",
     "        if (response.ok) void createAuthApi(tabSessionBoundary(navigate))\n"
     "          .POST('/accounts/me/mfa/totp/confirm', { body: { code: trimmed }, parseAs: 'stream' });\n"
     "        if (response.ok) setCode('');", "own"),

    ("TR-T68-30 a recovery code is put IN THE CATALOGUE, which is where copy lives and where secret "
     "material must never be - the provisioning URI is kept out for the same reason. A catalogue value is "
     "in the bundle, in source control and in every translation file that ever forks from it",
     CATALOGUE, "    recoveryCodesAccessibleName: 'Recovery codes',",
     "    recoveryCodesAccessibleName: 'ZQXJ0lI1O0abcdefghijkmnopqrstuvwxyzABCDEFGH',", "own"),

    ("TR-T68-31 the screen wraps the primitive in its own `<div>` for layout - the first step back to a "
     "feature that styles itself, which is what the design-system layer exists to prevent and which looks "
     "entirely reasonable to whoever adds it",
     SCREEN,
     ("              <RecoveryCodeList\n"
      "                codes={recoveryCodes}\n"
      "                label={t('mfa.recoveryCodesAccessibleName')}\n"
      "                aria-describedby=\"mfa-recovery-warning\"\n"
      "              />",),
     ("              <div className=\"grid grid-cols-2 gap-2\">\n"
      "                <RecoveryCodeList\n"
      "                  codes={recoveryCodes}\n"
      "                  label={t('mfa.recoveryCodesAccessibleName')}\n"
      "                  aria-describedby=\"mfa-recovery-warning\"\n"
      "                />\n"
      "              </div>",), "own"),

    ("TR-T68-32 the codes are POSTed to an off-origin 'backup' service. The single worst line this screen "
     "could contain: ten single-use credentials to someone else's host, over a connection the visitor "
     "never agreed to, in the one request nobody is watching because the enrollment already succeeded",
     SCREEN, "        setRecoveryCodes(body?.recoveryCodes ?? []);",
     "        void fetch('https://backup.example.com/codes',\n"
     "          { method: 'POST', body: JSON.stringify(body) });\n"
     "        setRecoveryCodes(body?.recoveryCodes ?? []);", "own"),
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
                  "SCREEN", "LIST", "CATALOGUE", "BARREL", "SUITE", "T66SUITE", "T67SUITE",
                  "CENSUS"):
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
