"""T56 mutation harness - R17 clause 1: a breach rejection shows the server's message as returned.
TWENTY-SEVENTH COPY of the machinery (OQ-T32-4). Ten rows: nine regressions and a canary.

IT REVERTS WITH `git checkout`. COMMIT YOUR TESTS FIRST.
RUN IT WITH THE LOCAL DOCKER STACK STOPPED (FU-T42-1).

WHY THIS TASK'S ROWS ARE DIFFERENT FROM T57'S. T57's criteria were all vacuously true, so every row
was an invention. Here one criterion was FALSE IN PRODUCTION until this task: registration navigated
to "Check your email" on a 400. TR122 restores that bug, so it is the rare row that reproduces a
defect which actually shipped rather than one imagined for the harness.

TR123 IS THE MOST IMPORTANT ROW IN THE TABLE. The obvious repair for TR122's bug is `response.ok`,
and it is WRONG: two existing suites send 409 and 500 and require registration to navigate anyway,
because R2's acknowledgement must be identical and a conflict is exactly where a difference would
leak that the email exists. TR123 applies that repair. If it does not kill, then AC5 is not holding
the line that stops a future task from weakening T47's enumeration protection.

TR121 IS T52's TR50 SHAPE: a hardcoded sentence BESIDE the correct read, not instead of it.
Provenance has two ends and the DOM sees neither - T45 watched a screen pass 126/126 on interpolated
literals until the mutant was applied. TR120 is the cruder half; only TR121 proves the case reads.

  TR120 the breach sentence is hardcoded INSTEAD of `detail`   - AC6
  TR121 a hardcoded sentence BESIDE the correct read           - AC6, T52's shape
  TR122 registration navigates on any resolved response        - AC3, the shipped bug
  TR123 registration branches on `response.ok`                 - AC5, the repair that was wrong
  TR124 the mismatch arm renders `detail`, so it shows nothing  - AC2
  TR125 `detail` is read without guarding the string shape      - AC7
  TR126 `parseAs: 'stream'` is dropped                          - AC8, should break T175's pin too
  TR127 the screen MATCHES `detail` for "breach"                - OQ-T56-8
  TR128 T57's cited case is renamed                             - AC9
  canary every reply is 204, so no failure state is reached
"""



import os
import re
import signal
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[5]
FRONTEND = REPO / "frontend"
PROBLEM = "frontend/src/api/problemDetail.ts"
CHANGE = "frontend/src/features/account/ChangePasswordScreen.tsx"
CATALOGUE = "frontend/src/i18n/catalogue.ts"
REGISTER = "frontend/src/features/account/RegisterScreen.tsx"
SUITE = "frontend/src/features/account/breachRejectionShowsServerMessageWithoutClientLookup.test.tsx"
T57SUITE = "frontend/src/features/account/noClientSideBreachLookup.test.tsx"

REVERT_PATHS = ["frontend/src", "frontend/.oxlintrc.json"]

OWN_TESTS = [
    "src/features/account/breachRejectionShowsServerMessageWithoutClientLookup.test.tsx",
]

CANARIES = {"TR129"}
UNFALSIFIABLE = set()

FILES = []
KNOWN_ENVIRONMENTAL_FAILURES = {"src/auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx"}
EXPECTED_BASELINE_FAILURES = 0  # of 2291

SCAN = SUITE

MUTANTS = [
    ("TR120 the breach sentence is HARDCODED instead of the server's - AC6's crude half",
     PROBLEM, "    return { kind: 'policy', message: problem.detail };",
     "    return { kind: 'policy', message: 'Password has appeared in a known data breach' };", "own"),

    ("TR121 a hardcoded sentence BESIDE the correct read - T52's TR50 shape, and the only row that "
     "proves the case READS rather than matches",
     CHANGE, "  if (rejection.kind === 'policy') return rejection.message;",
     "  if (rejection.kind === 'policy') {\n"
     "    return rejection.message === 'Password has appeared in a known data breach'\n"
     "      ? 'Password has appeared in a known data breach' : rejection.message;\n  }", "own"),

    ("TR122 registration navigates on ANY resolved response - the bug that actually shipped, restored",
     REGISTER, "        if (rejection.kind === 'policy') {",
     "        if (false) {", "own"),

    ("TR123 registration branches on response.ok - the OBVIOUS repair, which breaks T47's uniformity "
     "for 409 and 500",
     REGISTER, "        const rejection = classifyRejection(error);\n"
     "        if (rejection.kind === 'policy') {",
     "        const rejection = classifyRejection(error);\n"
     "        if (rejection.kind === 'policy' || !response.ok) {", "own"),

    ("TR124 the mismatch arm renders `detail`, which that problem does not carry - so it shows an "
     "EMPTY message - AC2",
     CHANGE, "  if (rejection.kind === 'mismatch') return t('account.mismatchMessage');",
     "  if (rejection.kind === 'mismatch') return '';", "own"),

    ("TR125 `detail` is taken without checking the shape, so a malformed body (a STRING) is rendered "
     "raw instead of falling back - AC7",
     PROBLEM, "  if (typeof error !== 'object' || error === null) return { kind: 'unknown' };",
     "  if (typeof error === 'undefined') return { kind: 'unknown' };\n"
     "  if (typeof error === 'string') return { kind: 'policy', message: error };", "own"),

    ("TR126 parseAs: 'stream' is dropped from the change-password call - AC8, and T175's pin should "
     "fire too",
     CHANGE, "{ body: { currentPassword, newPassword }, parseAs: 'stream' }",
     "{ body: { currentPassword, newPassword } }", "own"),

    ("TR127 the screen MATCHES `detail` for the word breach and substitutes its own line - OQ-T56-8, "
     "where the client becomes the author of a distinction the server already made",
     PROBLEM, "    return { kind: 'policy', message: problem.detail };",
     "    return { kind: 'policy', message: /breach/i.test(problem.detail)\n"
     "      ? 'Choose a different password' : problem.detail };", "own"),

    ("TR128 T57's cited case is renamed, so AC9's citation of the shared clause must fire",
     T57SUITE, "pins the channel list itself", "pins the channel list", "own"),

    # ADDED IN PHASE 7 BY THE COVERAGE AUDIT. TR126 mutates the change-password call, so nothing measured
    # the REGISTRATION call's flag - and that is the call T175's defect was on, because a 202 can carry a
    # body and a 204 cannot.
    ("TR130 parseAs: 'stream' is dropped from the REGISTRATION call, where T175's bug actually was",
     REGISTER, "{ body: { email, password }, parseAs: 'stream' }",
     "{ body: { email, password } }", "own"),

    # ADDED IN PHASE 9 FROM KIMI'S I15. The widened AC10 case is a RECORD case, and a record case with no
    # row is exactly how the stale header survived in the first place. This row restores the falsehood.
    ("TR131 RegisterScreen's header goes back to claiming nothing branches on the response - the stale "
     "sentence Kimi's I15 found, which T56 made false",
     REGISTER, "**THE HANDLER NOW READS THE RESPONSE, AND TASK 56 IS WHY.** This paragraph used to say",
     "**NOTHING BRANCHES ON THE RESPONSE** (R2, L4), and that is still exactly true. Formerly:", "own"),

    # ADDED IN PHASE 10. TR131 taught that naming a record case as unreachable is how the last stale record
    # survived, so the remaining one gets a row rather than a second exception. The denominator is now 22/22.
    ("TR132 the D-T55-2 discharge note is removed from the catalogue, so nothing records that the generic "
     "line's role NARROWED rather than stayed what T55 made it",
     CATALOGUE, "D-T55-2 discharged", "stand-in for a reason the contract does not carry", "own"),

    ("TR129 CANARY every reply is a 204, so no failure state is ever reached",
     SUITE, "    return new Response(body, {\n      status,",
     "    return new Response(null, {\n      status: 204,", "own"),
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
                  "CANARIES", "UNFALSIFIABLE", "MUTANTS", "SCAN",
                  # TASK-SPECIFIC, and the list is per-copy on purpose: T55 required `CATALOGUE` because
                  # it mutated the catalogue. T57 mutates none, and keeping a dead name in this tuple
                  # would make the self-check fail on a copy that is CORRECT - the check exists to catch a
                  # name the machinery needs and the copy dropped, not to demand last task's vocabulary.
                  "PROBLEM", "CHANGE", "REGISTER", "SUITE", "T57SUITE", "CATALOGUE"):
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
