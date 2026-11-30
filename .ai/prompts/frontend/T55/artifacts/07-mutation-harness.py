"""T55 mutation harness - R16: changing a password requires the CURRENT one.
TWENTY-FIFTH COPY of the machinery (OQ-T32-4). Nine rows: eight regressions and a canary.

WHAT THIS IS. Each mutant is a regression this task exists to prevent, applied to real source,
measured against a real baseline, and reverted. A case that cannot tell the mutant from the
original is a case that was never holding anything.

IT REVERTS WITH `git checkout`. COMMIT YOUR TESTS FIRST. It wipes the whole working tree under
the paths in REVERT_PATHS, not just the mutated file.

RUN IT WITH THE LOCAL DOCKER STACK STOPPED (FU-T42-1, diagnosed in T44).

TR86 IS DECLARED A SURVIVOR BEFORE IT RUNS, and that declaration is the row's whole value.
The frozen AC7 asserts the failure names NO reason, because `contracts/api/auth.yaml` declares
only a 204 for `POST /accounts/me/password` - so the generated client has no typed access to the
problem document, and the server's own `CURRENT_PASSWORD_MISMATCH` is invisible here. A mutant
that makes the failure name a reason therefore kills NOTHING: not because the suite is weak, but
because no case can see the difference. Predicting it as a survivor in advance is what turns an
absent instrument into a measurement. If it KILLS, the prediction was wrong and some case is
asserting more than the freeze allows; if it survives, the contract gap (OQ-T53-5) is real and
task 56 inherits a blocker rather than an opinion.

THE ROW THAT CARRIES THE SINGLETON. TR85 builds a boundary PER CALL instead of once. It must kill
ONLY the two-mounts-one-object case. If it kills nothing, AC11 is decorative and the one-per-tab
claim is held by nobody; if it kills widely, the suite is measuring boundary identity in places
that should not care, and the case is not isolating what it claims to.

WHY TR81 IS THE ONLY ROW THAT CAN KILL AC4. `createPublicAuthApi` sends the same request to the
same path with the same body - everything except the bearer. Every other case in the suite stays
green, which is exactly why the header assertion has to exist as its own case.

THE ROWS:

  TR81  createAuthApi -> createPublicAuthApi  - the bearer, and nothing else. The sessionless
                                               regression: same request, no Authorization header.
  TR82  the empty-current-password guard goes - R16 itself. The request leaves without the
                                               current password, which is the whole requirement.
  TR83  parseAs: 'stream' removed             - the source scan alone (a 204 cannot carry a body,
                                               so no fixture can reproduce the bug: T175).
  TR84  response.ok inverted                  - success and failure swap, so every status case and
                                               the success case must notice.
  TR85  the boundary is built PER CALL        - AC11's identity case, and only that.
  TR86  the failure NAMES A REASON            - DECLARED A SURVIVOR. See above.
  TR87  focus moves while submitting          - AC10's submitting clause, which no text case sees.
  TR88  a hardcoded English literal           - provenance's literal end.
  TR89  CANARY the screen renders nothing     - every behavioural case. The survivors must be
                                               exactly the source scans and the pure controls.
"""


import os
import re
import signal
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[5]
FRONTEND = REPO / "frontend"
SCREEN = "frontend/src/features/account/ChangePasswordScreen.tsx"
CATALOGUE = "frontend/src/i18n/catalogue.ts"
TABSESSION = "frontend/src/auth/tabSession.ts"
SUITE = "frontend/src/features/account/changePasswordRequiresCurrentPassword.test.tsx"

REVERT_PATHS = ["frontend/src"]

OWN_TESTS = [
    "src/features/account/changePasswordRequiresCurrentPassword.test.tsx",
]

CANARIES = {"TR89"}
UNFALSIFIABLE = set()

FILES = []  # empty = the whole suite, so inherited kills anywhere are visible
KNOWN_ENVIRONMENTAL_FAILURES = set()  # nothing excused, so nothing an excused file could hide

EXPECTED_BASELINE_FAILURES = 0  # of 2238

SUBMIT_CALL = "    void createAuthApi(tabSessionBoundary(navigate))"
GUARD = """    if (currentPassword === '') {
      setStatus('failure');
      return;
    }
"""
POST_LINE = ("      .POST('/accounts/me/password', { body: { currentPassword, newPassword }, "
             "parseAs: 'stream' })")
THEN_LINE = "      .then(({ response }) => setStatus(response.ok ? 'success' : 'failure'),"
FOCUS_LINE = "    if (status !== 'submitting' && status !== 'failure') headingRef.current?.focus();"
FAILURE_LINE = "          {status === 'failure' ? <Text>{t('account.failureMessage')}</Text> : null}"
SCAN = SUITE  # the machinery's copy self-check wants the name; this task mutates its own suite

MUTANTS = [
    # REPAIRED IN PHASE 10. Its first version swapped the call and NOT the import, so
    # `createPublicAuthApi` was an identifier that did not exist. Vitest does not typecheck, so instead of
    # failing to build it threw a ReferenceError the moment anything submitted, and ELEVEN cases died of
    # that rather than of a missing header - with the build gate in the kill list as the tell. AC4, the
    # bearer on the first authenticated request this SPA has ever made, was measured by NOTHING, and both
    # the self-review and the independent review stated the opposite. A mutant must be able to COMPILE, or
    # it measures the language rather than the claim.
    ("TR81 the screen uses the PUBLIC client, so the request goes out with no bearer - AC4 alone",
     SCREEN,
     ("import { createAuthApi } from '../../api/client';", SUBMIT_CALL),
     ("import { createAuthApi, createPublicAuthApi } from '../../api/client';",
      "    void createPublicAuthApi()"),
     "own"),

    ("TR82 the empty-current-password guard is deleted, so R16's requirement reaches the server as a blank",
     SCREEN, GUARD, "", "own"),

    ("TR83 parseAs: 'stream' is removed, so openapi-fetch parses a body a 204 cannot have (T175)",
     SCREEN, POST_LINE,
     "      .POST('/accounts/me/password', { body: { currentPassword, newPassword } })", "own"),

    ("TR84 response.ok is inverted, so a 204 fails and every rejection succeeds",
     SCREEN, THEN_LINE,
     "      .then(({ response }) => setStatus(response.ok ? 'failure' : 'success'),", "own"),

    ("TR85 the boundary is built PER CALL instead of once per tab - AC11's identity case and ONLY that",
     TABSESSION, "  boundary ??= createSessionBoundary(", "  boundary = createSessionBoundary(", "own"),

    ("TR86 the failure NAMES A REASON - declared a SURVIVOR before running, because the contract "
     "declares only a 204 and no case can see the difference (OQ-T53-5)",
     CATALOGUE, "failureMessage: 'Your password could not be changed.',",
     "failureMessage: 'Your current password is incorrect.',", "survivor"),

    ("TR87 focus moves while the request is in flight, which no text assertion can see",
     SCREEN, FOCUS_LINE, "    if (status !== 'failure') headingRef.current?.focus();", "own"),

    ("TR88 the failure copy is hardcoded in the screen, so L11's catalogue-only rule breaks silently",
     SCREEN, FAILURE_LINE,
     "          {status === 'failure' ? <Text>Your password could not be changed.</Text> : null}", "own"),

    # TR90 AND TR91 EXIST BECAUSE THE FIRST RUN WAS AUDITED CASE BY CASE rather than by its kill count.
    # Eight rows killed and nothing survived, which looks complete - but cross-referencing the 20 declared
    # `it()` names against the names the run printed showed TWO cases that no row touched: AC1's gate half
    # and AC11's control. A case no mutant reaches is unmeasured however green the table is.
    ("TR90 the session gate lets a tokenless visitor through, so the new screen is reachable with no session",
     "frontend/src/auth/RequireSession.tsx", "  const hasSession = Boolean(accessToken.current());",
     "  const hasSession = true;", "own"),

    # ITS FIRST VERSION DID NOT COMPILE, and it scored as a KILL: 69 failures of 2238, with the tsc gate
    # `lintRejectsHandWrittenBackendFetch` among them. `navigate` is not in scope in a zero-argument
    # function, so the row measured the type checker rather than the claim. The tell was the kill BREADTH,
    # not the table - which is the third time this project has scored a broken mutant as killed (T36, T173).
    ("TR91 resetTabSessionBoundary drops the navigate but KEEPS the boundary, so sign-out leaves a renewal "
     "able to settle against an ended session (R22)",
     TABSESSION, "  boundary = undefined;\n  latestNavigate = undefined;", "  latestNavigate = undefined;",
     "own"),

    # TR92-TR96 CLOSE THE FIVE CASES THAT ONLY THE CANARY KILLED (phase 9 §6). Phase 7 asked whether ANY
    # row kills a case and counted the canary; a canary that blanks the screen kills every rendering case
    # whatever each one claims, so it proves the suite is alive and nothing about a specific claim.
    ("TR92 the heading renders the SUCCESS copy, so the screen is reachable but is not this screen - AC1's "
     "signed-in half, which only the canary was holding",
     SCREEN, "{t('account.heading')}", "{t('account.success')}", "own"),

    ("TR93 both fields carry the SAME label, which a count of two cannot see - AC2's distinctness half",
     SCREEN, "{t('account.newPasswordLabel')}", "{t('account.currentPasswordLabel')}", "own"),

    ("TR94 the current password is written to sessionStorage - AC8's storage half, and the row that makes "
     "the prototype spy load-bearing rather than merely correct",
     SCREEN, "    setStatus('submitting');",
     "    globalThis.sessionStorage.setItem('checky.draft', currentPassword);\n    setStatus('submitting');",
     "own"),

    ("TR95 focus is taken ONLY on success, so an arriving visitor is left on the body - AC10's arrival half",
     SCREEN, FOCUS_LINE, "    if (status === 'success') headingRef.current?.focus();", "own"),

    ("TR96 focus is taken ONLY on arrival, so success unmounts the form and drops focus to the body - "
     "AC10's success half, and the mirror image of TR95",
     SCREEN, FOCUS_LINE, "    if (status === 'form') headingRef.current?.focus();", "own"),

    # TR97-TR99 EXIST BECAUSE REPAIRING TR81 UNMASKED THEM. While TR81 threw a ReferenceError it killed
    # eleven cases, and three of those had no other targeted row - so the broken mutant was not merely
    # measuring nothing, it was HIDING which cases were unmeasured. A broken row inflates the coverage of
    # every case it touches. That is the part worth remembering: fixing a bad instrument makes the picture
    # look WORSE before it is better, and a repair that does not re-audit coverage leaves new holes open.
    ("TR97 the two passwords are sent in each other's places, so the new password is offered as the current "
     "one - AC3's body, which a path-and-method assertion cannot see",
     SCREEN, "body: { currentPassword, newPassword }",
     "body: { currentPassword: newPassword, newPassword: currentPassword }", "own"),

    ("TR98 the empty-password guard fires for EVERY password, so nothing ever reaches the server - AC5's "
     "CONTROL, and it kills broadly by construction because the control's claim IS the happy path",
     SCREEN, "    if (currentPassword === '') {", "    if (currentPassword !== undefined) {", "own"),

    ("TR99 a dropped connection leaves the screen SUBMITTING instead of failing, so the one origin that "
     "arrives by rejection stops matching the three that arrive by status - AC7's reject arm",
     SCREEN, "        () => setStatus('failure'));", "        () => setStatus('submitting'));", "own"),

    ("TR89 CANARY the screen renders nothing at all",
     SCREEN, "  return (", "  return null;\n  // eslint-disable-next-line no-unreachable\n  return (", "own"),
]


# --- COPY SELF-CHECK -------------------------------------------------------------------------------
# COPY 20 LOST TWO NAMES AND FOUND OUT 40 MINUTES INTO A RUN. This harness is carried forward by hand
# every task, and the header is where it gets spliced: T48 lost `FRONTEND`, T49 lost `os`/`re`/`signal`,
# and this copy lost `FILES` and `KNOWN_ENVIRONMENTAL_FAILURES` - the second time the loss was in the
# CONSTANTS rather than the imports, which is why checking the imports alone was not enough.
#
# So the names the machinery below needs are asserted HERE, before a single mutant is applied, rather
# than being discovered by a NameError after the baseline has been run.
for _required in ("os", "re", "signal", "subprocess", "sys", "Path", "REPO", "FRONTEND", "REVERT_PATHS",
                  "OWN_TESTS", "FILES", "KNOWN_ENVIRONMENTAL_FAILURES", "EXPECTED_BASELINE_FAILURES",
                  "CANARIES", "UNFALSIFIABLE", "MUTANTS", "SCREEN", "SCAN", "CATALOGUE"):
    if _required not in dir():
        raise SystemExit(f"the copy lost `{_required}` - restore it before running anything")


def as_tuple(value):
    return value if isinstance(value, tuple) else (value,)


def edits_of(path, old, new):
    """One mutant, one or more (path, old, new) triples. A single replacement cannot express a
    REORDER, a move, or - new in this copy - a change that spans five files."""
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
        # as `.ts` - a file that does not exist. Nine copies printed corrupt file lists (phase 8, I4).
        # ELEVENTH COPY. The tenth collected files from `FAIL` lines and case names from `×` lines, as two
        # independent sets - so `in:` named every file that had ANY failure, including one whose only
        # failing case was already failing at baseline. A `FAIL` line carries both halves itself
        # (`FAIL  <file> > <suite> > <case>`), so they are read from the same line and stay paired.
        match = re.search(r"\bFAIL\b\s+(\S+\.tsx?)\b(.*)$", stripped)
        if match:
            pairs.append((match.group(1), match.group(2).split(" > ")[-1].strip()))
        # NAMES COME FROM `×` LINES ONLY. vitest prints every failing case TWICE - once in the file
        # listing and once in the summary - so taking names from both sources printed each kill twice.
        # The FAIL line is used for the file/case PAIRING above and for nothing else.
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

    Phase 11's F1, with its mechanism corrected. A default SIGTERM terminates without unwinding, so
    the per-row `finally` does not run and whichever mutant was live stays on disk - production
    source, modified, in a tree the next `git add` would stage. SIGHUP is here for the same reason:
    a background run outliving its shell.

    `os._exit` ON PURPOSE. Reverting and then letting SystemExit propagate would revert a second time
    through the `finally`, out of a signal handler, while a vitest child is still mid-run. The tree is
    already clean by then, so there is nothing left worth unwinding for, and an immediate exit cannot
    be interrupted again halfway through the revert it is doing.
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

    TWO THINGS THIS CATCHES, and task 46 paid for both (phase 7's F3, phase 8's I5).

    A LEFTOVER MUTANT. `revert()` runs after a row, so a process killed between the mutation and the
    revert leaves production source modified - which happened: the host reaped this harness mid-row under
    memory pressure and left `ADVISORY_MINIMUM_CODE_POINTS = 11` in the tree. The next run's baseline guard
    would catch that one only BECAUSE it breaks tests; a leftover from an unfalsifiable row like TR24 or
    TR50 changes nothing observable, would pass every guard, and would be committed by the next `git add`.

    UNCOMMITTED TEST EDITS. `main()`'s first act is `revert()`, which is `git checkout --` plus
    `git clean -fq`: it DESTROYS uncommitted work under those paths without asking. That cost 19 cases in
    T14 and 5 in T15 and has been a standing rule ever since; a rule a tool can enforce should not stay a
    rule people remember.
    """
    out = subprocess.run(["git", "status", "--porcelain", "--", *REVERT_PATHS],
                         cwd=REPO, capture_output=True, text=True, check=False)
    return [line for line in out.stdout.splitlines() if line.strip()]


def preflight():
    """Every anchor in its file, exactly once, REPLAYED IN MEMORY so a mid-mutant ambiguity is caught
    before any verdict prints. T36 shipped a BROKEN row that the per-anchor check on unmutated text had
    passed, and BROKEN is not a survivor, so the run still ended `survivors: none`."""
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
    """`base` is (failed, total, cases) from the unmutated run. Two guards phase 7 did not have:

    A MUTANT THAT STOPS A FILE FROM LOADING IS BROKEN, NOT KILLED. RD11 was a syntax error; 23 suites
    failed to PARSE and the raised failure count was credited as a kill, with `broken: none` printed
    underneath (F2, I2). A file that cannot be loaded contributes NO tests, so the total drops - and that
    is the one signal which separates "a case caught it" from "nothing ran". T36 lost the same way.

    ATTRIBUTION IS BY CASE NAME, NOT BY FILE. Subtracting the whole known-environmental FILE hid RD16's
    real kill inside it and printed `killed in: []` (F3, I3). What is subtracted now is the set of case
    names that already fail at baseline, so the other 32 cases in that file - including the only
    end-to-end build gate in the repository - can kill a mutant and be seen doing it."""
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
    # ELEVENTH COPY: `in:` names only files holding a NEW failure. The tenth printed every file with any
    # failure at all, so a file whose sole failure was the environmental one was reported as a killer.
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
        # THE REVERT IS IN A `finally` (phase 7's F3), AND A `finally` IS NOT ENOUGH. Measured, because
        # phase 11's F1 said the revert only runs after every row and that is not true - it is per row,
        # right here. What is true is the conclusion: a default SIGTERM does not unwind the stack, so this
        # `finally` never runs and the live mutant stays on disk. Both signals were measured rather than
        # reasoned about: SIGINT exits -2 with the revert DONE (Ctrl-C raises KeyboardInterrupt, so the
        # phase 9 comment was right about Ctrl-C), SIGTERM exits -15 with the mutant STILL THERE. That is
        # the signal a killed background run gets, which is how this harness has actually been interrupted
        # twice. `install_signal_reverts()` below closes it. SIGKILL still cannot be covered by anything,
        # and `dirty()` is what covers that, on the next run.
        try:
            lost, was_broken, _names, by_own = score(label, base)
        finally:
            revert()
        # A BROKEN ROW IS NOT AN OUTCOME. `score` returns (None, True, None, False) for BROKEN, which
        # this line read as "not a survivor, not own" and printed as KILLED/inherited - the exact sin the
        # guard inside `score` exists to prevent, one level up. The kill COUNT already excluded it; the
        # table credited it. Eleven copies carried this and only this one had a BROKEN row to expose it.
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

    # THE PHASE 7 VERDICT. A survivor here is expected for every row phase 10 owns; what matters is a
    # row whose outcome disagrees with its expectation.
    print("\n--- expectation vs outcome ---")
    disagreed = []
    for key, (outcome, expect) in sorted(outcomes.items()):
        if outcome == "BROKEN":
            flag = "DISAGREES - nothing ran, so this criterion is UNMEASURED"
        elif expect == "survivor":
            # TASK 55 TAUGHT THE TABLE THIS LABEL, and the hole it found is worse than the missing case.
            # T55 declared TR86 a survivor in advance using the string "survivor", which this table did
            # not know - so it fell through to the final `else` and printed "as expected" for a row whose
            # prediction had been FALSIFIED. An unknown expectation silently read as agreement, which is
            # the one thing an expectation table exists not to do. The `raise` below closes the class of
            # bug rather than this instance of it: any future typo now stops the run.
            flag = "as expected" if outcome == "SURVIVED" else f"DISAGREES - predicted survivor, got {outcome}"
        elif expect == "unfalsifiable":
            flag = "as expected" if outcome == "SURVIVED" else "DISAGREES - it has an observable effect"
        elif expect == "phase 10":
            flag = "as expected" if outcome == "SURVIVED" else f"DISAGREES - already killed ({outcome})"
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
