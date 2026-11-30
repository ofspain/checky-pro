"""T54 mutation harness - R15's failure half: every way a reset can fail shows the SAME thing.
TWENTY-FOURTH COPY of the machinery (OQ-T32-4). OQ-T54-4 AMENDMENT COPY: thirteen rows.

WHAT THIS IS. Each mutant is a regression this task exists to prevent, applied to real source,
measured against a real baseline, and reverted. A case that cannot tell the mutant from the
original is a case that was never holding anything.

IT REVERTS WITH `git checkout`. COMMIT YOUR TESTS FIRST. It wipes the whole working tree under
the paths in REVERT_PATHS, not just the mutated file.

RUN IT WITH THE LOCAL DOCKER STACK STOPPED (FU-T42-1, diagnosed in T44).

WHY AC11 LIVES HERE AND NOWHERE ELSE. T53 already shipped this screen, so every case in this
task passed the moment it was written - there is no red-first run to point at. "Every new case
fails before its claim is true" is therefore satisfied by these rows or not at all (D-T54-2).
T48 recorded what happens when that is taken on trust: it wrote a case expecting it to FAIL
when task 49 landed, and it PASSED.

THE TWO ROWS THAT CARRY THE TASK. Everything else here is a leak or a lie; these two are about
whether the suite's two headline instruments MEASURE anything.

  TR69 changes what ONE status renders. The nine-row loop must lose exactly ONE row. If it loses
       nine, the loop is one assertion written nine times and the eight extra rows are decoration.

  TR70 moves focus for two origins and not the third. The cross-origin case must die on it while
       every text assertion in the suite stays green - which is the whole point of comparing the
       focus target as well as the markup. A mutant that killed the text cases too would prove
       nothing about AC4 specifically.

WHY TR68 MUTATES THE CATALOGUE AND NOT THE SCREEN. `FAILURE_TEXT` is derived from
`en.passwordReset.failureMessage`, so changing the catalogue sentence leaves all nineteen text
comparisons TRUE - they compare the screen against whatever the catalogue now says. Only the
vocabulary can see that the new sentence names a cause. That is the isolation: one edit, and the
suite's reason-naming instrument is the only thing that notices.

THE ROWS:

  TR67  the failure copy is hardcoded in the screen - provenance's literal end, and nothing else:
                                            the rendering is byte-identical, so every behavioural
                                            case stays green.
  TR68  the CATALOGUE sentence names a cause - the vocabulary and its own guard, alone.
  TR69  a 429 renders the form, not the failure - exactly one row of the status loop.
  TR70  focus skips the tokenless origin  - the cross-origin comparison, via the focus target.
  TR71  the failure renders the token     - AC6, plus every text comparison (the token is on screen).
  TR72  the failure offers a link         - AC9, the row that makes OQ-T54-1's decision load-bearing.
  TR73  the owning case is RENAMED        - the attribution pin left in T53's suite by the rewrite.
  TR74  CANARY the failure branch renders the FORM instead - every case that looks at the failure
                                            state. The survivors must be exactly the source scans.
"""

import os
import re
import signal
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[5]
FRONTEND = REPO / "frontend"
SCREEN = "frontend/src/features/account/PasswordResetScreen.tsx"
CATALOGUE = "frontend/src/i18n/catalogue.ts"
SUITE = "frontend/src/features/account/passwordResetFailureUsesSameUniformMessage.test.tsx"

REVERT_PATHS = ["frontend/src"]

OWN_TESTS = [
    "src/features/account/passwordResetFailureUsesSameUniformMessage.test.tsx",
    "src/features/account/passwordResetSuccessSaysSignInOnThisDeviceOnly.test.tsx",
]

CANARIES = {"TR74"}
UNFALSIFIABLE = set()

FILES = []  # empty = the whole suite, so inherited kills anywhere are visible
KNOWN_ENVIRONMENTAL_FAILURES = set()  # nothing excused, so nothing an excused file could hide

EXPECTED_BASELINE_FAILURES = 0  # of 2213

FAILURE_TEXT_LINE = "          <Text>{t('passwordReset.failureMessage')}</Text>"
ACTION_LINE = ("          <TextLink to={`/${PASSWORD_RESET_REQUEST_PATH}`}>"
               "{t('passwordReset.failureAction')}</TextLink>")
SCAN = SUITE  # the machinery's copy self-check wants the name; this task mutates its own suite

MUTANTS = [
    ("TR67 the failure copy is hardcoded in the screen, so L11's catalogue-only rule is broken silently",
     SCREEN, FAILURE_TEXT_LINE, "        <Text>This reset link is not valid.</Text>", "own"),

    ("TR68 the catalogue sentence names a cause, which only the vocabulary can see",
     CATALOGUE, "failureMessage: 'This reset link is not valid.',",
     "failureMessage: 'This reset link has expired.',", "own"),

    ("TR69 a 429 renders the form instead of the failure - exactly ONE row of the loop, or the loop is one "
     "assertion written nine times",
     SCREEN, "      .then(({ response }) => setStatus(response.ok ? 'success' : 'failure'), "
     "() => setStatus('failure'));",
     "      .then(({ response }) => setStatus(response.ok ? 'success' "
     ": response.status === 429 ? 'form' : 'failure'), () => setStatus('failure'));", "own"),

    ("TR70 focus skips the tokenless origin, so two origins hold focus on the heading and one does not",
     SCREEN, "    if (status !== 'submitting') headingRef.current?.focus();",
     "    if (status !== 'submitting' && !missingToken) headingRef.current?.focus();", "own"),

    ("TR71 the failure renders the token, so a one-time credential is on screen and in the DOM",
     SCREEN, FAILURE_TEXT_LINE,
     "        <Text>{t('passwordReset.failureMessage')}{token}</Text>", "own"),

    ("TR72 a SECOND action appears beside the first, so `exactly one` stops being true",
     SCREEN, ACTION_LINE,
     ACTION_LINE + "\n          <TextLink to={`/${SIGN_IN_PATH}`}>"
     "{t('passwordReset.failureAction')}</TextLink>", "own"),

    ("TR73 the owning case is renamed, so the attribution pin the rewrite left in T53's suite must fire",
     SUITE, "renders the uniform failure for every status - ",
     "renders the uniform message for every status - ", "own"),

    # ======================================================================================================
    # PHASE 10's THREE NEW ROWS - the gaps phase 7 named and Kimi's I10/I11/I12 confirmed.
    # ======================================================================================================
    ("TR75 a failure origin is DELAYED, so the uniform failure arrives late on one path and not the others",
     SCREEN, "() => setStatus('failure'));",
     "() => setTimeout(() => setStatus('failure'), 50));", "own"),

    ("TR76 an EMPTY token counts as present, so `?token=` offers the form instead of the uniform failure",
     SCREEN, "  const missingToken = token === null || token === '';",
     "  const missingToken = token === null;", "own"),

    ("TR77 a BUTTON appears beside the action, which the `exactly one anchor` count cannot see",
     SCREEN, ACTION_LINE,
     ACTION_LINE + "\n          <SubmitButton>{t('passwordReset.failureAction')}</SubmitButton>", "own"),

    # ======================================================================================================
    # OQ-T54-4's THREE ROWS. The owner reversed the no-action decision, so the rows that measured the
    # ABSENCE are gone and these measure the ACTION. TR79 is the sharp one: a link to the wrong screen
    # leaves every text comparison true, because the COPY is unchanged and only the href moved.
    # ======================================================================================================
    ("TR78 the action is REMOVED, which is exactly what T54 shipped before the owner reversed OQ-T54-4",
     SCREEN, "\n" + ACTION_LINE, "", "own"),

    ("TR79 the action leads to SIGN-IN instead of the reset-request form - same copy, different href",
     SCREEN, "<TextLink to={`/${PASSWORD_RESET_REQUEST_PATH}`}>{t('passwordReset.failureAction')}",
     "<TextLink to={`/${SIGN_IN_PATH}`}>{t('passwordReset.failureAction')}", "own"),

    ("TR80 the action's own copy names a reason, which L4 forbids of the control as much as the message",
     CATALOGUE, "failureAction: 'Request a new link',",
     "failureAction: 'Request a new link - that one expired',", "own"),

    ("TR74 CANARY the failure branch renders the FORM instead of the uniform failure",
     SCREEN, "      ) : status === 'failure' ? (", "      ) : false as boolean ? (", "own"),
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
        else:
            flag = "as expected"
        if flag != "as expected":
            disagreed.append(key)
        print(f"  {key:<6} expected {expect:<13} got {outcome:<16} {flag}")
    print(f"\ndisagreements: {disagreed or 'none'}")
    return 1 if broken else 0


if __name__ == "__main__":
    sys.exit(main())
