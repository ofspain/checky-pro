"""T58 mutation harness - R30 + L4: the five account states produce one outcome on every public form.
TWENTY-EIGHTH COPY of the machinery (OQ-T32-4). Eleven rows: ten regressions and a canary.

IT REVERTS WITH `git checkout`. COMMIT YOUR TESTS FIRST.

REVERT_PATHS INCLUDES THE CONTRACT, because TR-T58-8 mutates `contracts/api/auth.yaml`. A mutant outside
the revert set is never undone and contaminates every later row - 19 cases lost that way in T14, 5 in T15.

WHY AC4 NEEDS TWO ROWS. Phase 4 rejected Kimi's finding 8, which claimed these screens carry no styling and
recommended asserting ABSENCE. The screens' own source carries none; they compose `app/ui` primitives that
carry plenty. Asserting absence would have reproduced the vacuity T29's own AC4 comment records - five empty
lists are perfectly identical, and it passed that way for 27 units. So AC4 asserts SAMENESS **and**
NON-EMPTINESS, and the two halves need separate rows (TR-T58-6, TR-T58-7) or the correction is unmeasured.

AC9 IS THE ROW-TARGET NOBODY EXPECTS. It asserts a LEAK EXISTS: after T56, a 400 whose detail names an
account state is rendered verbatim, and the owner chose to trust the server and pin the contract. TR-T58-2
suppresses that rendering - the change a well-meaning later task would make - and must kill AC9, because
that is the signal a reversal needs to produce.
"""



import os
import re
import signal
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[5]
FRONTEND = REPO / "frontend"
RESET = "frontend/src/features/account/PasswordResetRequestScreen.tsx"
REGISTER = "frontend/src/features/account/RegisterScreen.tsx"
RESEND = "frontend/src/features/account/ResendVerificationScreen.tsx"
SUITE = "frontend/src/features/account/accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx"
T29SUITE = "frontend/src/auth/identityErrorsIndistinguishableAcrossAccountStates.test.tsx"
CONTRACT = "contracts/api/auth.yaml"

REVERT_PATHS = ["frontend/src", "contracts/api/auth.yaml"]

OWN_TESTS = [
    "src/features/account/accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx",
]

CANARIES = {"TR-T58-11"}
UNFALSIFIABLE = set()

FILES = []
KNOWN_ENVIRONMENTAL_FAILURES = {"src/auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx"}
EXPECTED_BASELINE_FAILURES = 0  # of 2314

SCAN = SUITE

MUTANTS = [
    ("TR-T58-1 the reset-request settle handler READS the response and branches on the state - the row the "
     "freeze names, and the regression AC1b exists to catch",
     RESET, "      .then(() => setStatus('acknowledged'), () => setStatus('unsent'));",
     "      .then(({ error }) => setStatus(\n"
     "        JSON.stringify(error ?? {}).includes('suspended') ? 'unsent' : 'acknowledged',\n"
     "      ), () => setStatus('unsent'));", "own"),

    ("TR-T58-2 register SUPPRESSES the server sentence - the well-meant change that reverses the owner "
     "decision; must kill AC9",
     REGISTER, "          setRejectionMessage(rejection.message);",
     "          setRejectionMessage('');", "own"),

    ("TR-T58-3 an ACCOUNT_STATES row is RENAMED (never deleted - deleting removes an it.each row and scores "
     "BROKEN, T57's TR118)",
     SUITE, "{ state: 'deleted', status: 400, detail: 'This account was deleted' },",
     "{ state: 'removed', status: 400, detail: 'This account was deleted' },", "own"),

    ("TR-T58-4 the fifth fixture's sentence is made EQUAL to the fourth's, collapsing the fixtures that "
     "every equivalence below depends on - Kimi's F2 objection made executable",
     SUITE, "detail: 'This account was deleted' },",
     "detail: 'This account has been suspended' },", "own"),

    ("TR-T58-5 a timer defers the acknowledgement, which L4 forbids outright (no lockout timers)",
     RESET, "      .then(() => setStatus('acknowledged'), () => setStatus('unsent'));",
     "      .then(() => setTimeout(() => setStatus('acknowledged'), 100),\n"
     "        () => setStatus('unsent'));", "own"),

    ("TR-T58-6 AC4's SAMENESS half: the style collector stops reporting the class attribute, so five "
     "differently-styled states would compare equal",
     SUITE, "    for (const attribute of ['class', 'style']) {\n"
     "      const value = node.getAttribute(attribute);\n"
     "      if (value !== null) styles.push(`${node.nodeName.toLowerCase()}[${attribute}=${value}]`);",
     "    for (const attribute of ['style']) {\n"
     "      const value = node.getAttribute(attribute);\n"
     "      if (value !== null) styles.push(`${node.nodeName.toLowerCase()}[${attribute}=${value}]`);",
     "own"),

    ("TR-T58-7 AC4's NON-EMPTINESS half: the collector returns nothing at all, which five empty lists make "
     "perfectly identical - the vacuity T29 sat on for 27 units",
     SUITE, "  return { text: container.textContent ?? '', pathname, shape, styles };",
     "  return { text: container.textContent ?? '', pathname, shape, styles: [] };", "own"),

    ("TR-T58-8 the contract gains a THIRD problem type, shaped like an account state - must kill AC3",
     CONTRACT, "        - https://checky.pro/problems/current-password-mismatch",
     "        - https://checky.pro/problems/current-password-mismatch\n"
     "        - https://checky.pro/problems/account-suspended", "own"),

    ("TR-T58-9 T29's cited assertion is renamed, so AC7's citation of the shared clause must fire",
     T29SUITE, "produces an identical struct for all five", "produces an identical struct for the five",
     "own"),

    ("TR-T58-10 a production module fetches an admin account endpoint with no route - the shape AC6's "
     "second half exists for, because the generated client can reach eight of them",
     RESET, "      .then(() => setStatus('acknowledged'), () => setStatus('unsent'));",
     "      .then(() => { void fetch('/admin/accounts/me'); setStatus('acknowledged'); },\n"
     "        () => setStatus('unsent'));", "own"),

    # ---- ADDED BY THE PHASE 7 COVERAGE AUDIT -------------------------------------------------------
    # The first pass scored 10/10 killed and 12 of 23 cases targeted. Every row aimed at RESET left its
    # RESEND twin unmeasured, which is the mirror-surface blind spot: a suite over three surfaces needs
    # rows on more than one of them, or the second surface is carried by the first's reputation.
    ("TR-T58-12 the RESEND settle handler reads the response and branches - TR-T58-1's mirror, without "
     "which resend-verification's equivalence and AC1b are unmeasured",
     RESEND, "      .then(() => setStatus('acknowledged'), () => setStatus('unsent'));",
     "      .then(({ error }) => setStatus(\n"
     "        JSON.stringify(error ?? {}).includes('deleted') ? 'unsent' : 'acknowledged',\n"
     "      ), () => setStatus('unsent'));", "own"),

    ("TR-T58-13 a timer defers RESEND's acknowledgement - TR-T58-5's mirror, and the row that measures "
     "AC5's resend arm",
     RESEND, "      .then(() => setStatus('acknowledged'), () => setStatus('unsent'));",
     "      .then(() => setTimeout(() => setStatus('acknowledged'), 100),\n"
     "        () => setStatus('unsent'));", "own"),

    ("TR-T58-14 register NAVIGATES for one state instead of staying on the form, so its redirect target "
     "varies with the account state - the case AC1's register arm exists for",
     REGISTER, "        if (rejection.kind === 'policy') {",
     "        if (rejection.kind === 'policy' && !rejection.message.includes('deleted')) {", "own"),

    ("TR-T58-15 a SURFACES row is RENAMED, which would silently shrink the claim to two surfaces",
     SUITE, "    endpoint: '/accounts/resend-verification',",
     "    endpoint: '/accounts/resend-verify',", "own"),

    ("TR-T58-16 SURFACES gains a TOKEN-state surface, which T59 owns - must kill AC8's boundary pin",
     SUITE, "] as const;\n\nconst T29_SUITE",
     "  {\n    route: 'verify',\n    endpoint: '/accounts/verify-email',\n    readsResponse: false,\n"
     "    outcome: (_fixture: StateFixture) => en.resend.acknowledgedHeading,\n  },\n] as const;\n\nconst T29_SUITE",
     "own"),

    ("TR-T58-17 an endpoint gains a 423, the status an account state would travel in - must kill AC3's "
     "first case, which TR-T58-8 (the enum row) does not reach",
     # ANCHORED ON THE SCHEMA REF, because the two endpoints' responses blocks are BYTE-IDENTICAL and the
     # harness refused a 2-match anchor rather than print BROKEN and report `survivors: none` - the guard
     # working exactly as T57's TR118 taught it to.
     CONTRACT, "              $ref: '#/components/schemas/ResendVerificationRequest'\n      responses:\n        '200':",
     "              $ref: '#/components/schemas/ResendVerificationRequest'\n      responses:\n        '423':\n          description: Account locked.\n        '200':", "own"),

    # The last two, so nothing is excused. T56 excused two "record" cases as unreachable by any production
    # mutant and a reviewer found a stale header behind one of them; both of these are reachable.
    ("TR-T58-18 AC5's control renders its sentence IMMEDIATELY, so the control stops proving that the "
     "clock-at-zero assertion can fail at all",
     SUITE, "    const timer = setTimeout(() => setText('late'), 100);",
     "    const timer = setTimeout(() => setText('late'), 0);\n    setText('late');", "own"),

    ("TR-T58-19 the contract gains one of the five state SENTENCES as a description, voiding AC9's "
     "\"trust the server\" rationale - the pairing AC3 and AC9 must be read together for",
     CONTRACT, "            Always returned regardless of whether the email was already registered",
     "            Always returned regardless of whether the email was already registered. This account is locked after too many attempts.", "own"),

    ("TR-T58-11 CANARY the form is never submitted, so no surface reaches an outcome at all",
     SUITE, "  await act(async () => { container.querySelector<HTMLButtonElement>('button[type=\"submit\"]')!.click(); });",
     "  await act(async () => { void container; });", "own"),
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
                  "RESET", "REGISTER", "RESEND", "SUITE", "T29SUITE", "CONTRACT"):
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
