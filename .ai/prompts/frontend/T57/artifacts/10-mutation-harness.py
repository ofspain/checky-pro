"""T57 mutation harness, PHASE 10 RE-RUN - R17 clause 2: the client never calls a breach-range service.
TWENTY-SIXTH COPY of the machinery (OQ-T32-4). Eleven rows: ten regressions and a canary.

IT REVERTS WITH `git checkout`. COMMIT YOUR TESTS FIRST. It wipes the whole working tree under
the paths in REVERT_PATHS, not just the mutated file.

RUN IT WITH THE LOCAL DOCKER STACK STOPPED (FU-T42-1, diagnosed in T44).

WHY THIS TASK NEEDS THE HARNESS MORE THAN MOST. Every criterion here is VACUOUSLY TRUE on the
code as it stands - measured in phase 0, every forbidden needle has zero hits. So no case in this
suite can have failed before its claim was true, and "the criterion is held" means exactly "a
mutant that breaks it dies" and nothing else (T40's lesson, restated by T55's D-T55-2).

TR109 IS DECLARED A SURVIVOR BEFORE IT RUNS, and it is a different kind of prediction from the
one T55 got wrong. T55's TR86 predicted the SUITE'S REACH and was wrong because it confused the
generated client with the catalogue. TR109 predicts a PROPERTY OF THE INSTRUMENT: the scan strips
comments, so a needle planted in prose must NOT be a violation. If it kills, the scan reads prose
and its clean pass over `AppShell.tsx` - which really does say `innerHTML` in a comment - was
luck. TR110 plants the same needle in CODE in the same file and must kill. Alone, each row is
satisfiable by a scan that is wrong in the other direction; together they are one measurement.

THE ROWS:

  TR100 a SECOND subtle.digest caller     - AC1's upper bound.
  TR101 pkce.ts STOPS calling it          - AC1's LOWER bound, the half an upper bound misses
                                            because zero is not more than one.
  TR102 the algorithm becomes SHA-1       - AC2, the one algorithm only a range lookup needs.
  TR103 the isValidCodeVerifier guard goes - AC3. A real regression, not the planted literal Kimi's
                                            phase 3 F5 called artificial.
  TR104 a range lookup via sendBeacon     - AC5 and AC6 together; the row closest to the threat.
  TR105 the same via new Image().src      - the channel the lint ban deliberately does NOT cover,
                                            so AC5's scan is its only holder.
  TR106 the password percent-encoded in a third-party URL - AC7, and it dies only if the check
                                            DECODES (T53's miss).
  TR107 the cited case is RENAMED         - AC8's citation of lintRejectsHandWrittenBackendFetch.
  TR108 the path extraction returns EMPTY - AC6's lower bound. This bug HAPPENED in phase 6 (the
                                            generator emits double quotes) and the bound caught it.
  TR109 a needle planted in a COMMENT     - DECLARED SURVIVOR. See above.
  TR110 the same needle planted in CODE   - must kill. TR109's other half.
  canary the recorder is disabled         - every behavioural case must die, or AC6/AC7 are
                                            negatives over a list nothing fills (T42).
"""



import os
import re
import signal
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[5]
FRONTEND = REPO / "frontend"
PKCE = "frontend/src/auth/pkce.ts"
SCREEN = "frontend/src/features/account/ChangePasswordScreen.tsx"
APPSHELL = "frontend/src/app/AppShell.tsx"
TOKEN = "frontend/src/auth/accessToken.ts"
SUITE = "frontend/src/features/account/noClientSideBreachLookup.test.tsx"
LINTSUITE = "frontend/src/api/lintRejectsHandWrittenBackendFetch.test.ts"
APICLIENT = "libs/ts/api-client/src/index.ts"
INDEXHTML = "frontend/index.html"
REGISTER = "frontend/src/features/account/RegisterScreen.tsx"
RESET = "frontend/src/features/account/PasswordResetScreen.tsx"

# PHASE 10 WIDENED THIS, AND IT HAD TO BE WIDENED FIRST. Phase 9 found that the scan read `frontend/src`
# alone while the SPA also ships `libs/ts/api-client/src`, so the new rows mutate files OUTSIDE the old
# revert set. A mutant outside REVERT_PATHS is NEVER UNDONE and contaminates every row after it - it cost
# 19 cases in T14 and 5 in T15. The rule is that anything a row can touch must be revertible.
REVERT_PATHS = ["frontend/src", "frontend/.oxlintrc.json", "libs/ts/api-client/src", "frontend/index.html"]

OWN_TESTS = [
    "src/features/account/noClientSideBreachLookup.test.tsx",
]

CANARIES = {"TR114"}
UNFALSIFIABLE = set()

FILES = []  # empty = the whole suite, so inherited kills anywhere are visible

# FU-T42-1, and the FIRST run of this harness refused because of it: the baseline came back 3 failed of
# 2176 - 89 tests short, so files had not even loaded - and the guard reverted and stopped rather than
# measuring against a floor it could not trust. Re-measured with nothing else running, the same suite
# fails 2 of 2265. It is load-sensitive, it is a known pre-existing follow-up, and it is NOT the
# end-to-end build gate, which is the file T173 warned never to excuse.
#
# Excusing it is safe HERE for a reason worth stating: the machinery gates on failing FILES but excludes
# baseline-failing CASES BY NAME from every attribution, so the other cases in this file can still
# register kills and the two flaky ones cannot be credited as any mutant's work. The residual hazard is a
# case that PASSES at baseline and flakes during a mutant run, which would read as a false kill - so §4
# of the phase 7 artifact checks that no row's kill list lies only inside this file.
KNOWN_ENVIRONMENTAL_FAILURES = {"src/auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx"}

EXPECTED_BASELINE_FAILURES = 0  # of 2267; the flaky file passed on the phase 7 final run too

DIGEST = "  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));"
GUARD = """  if (!isValidCodeVerifier(verifier)) {
"""
SUBMIT = "    setStatus('submitting');"
SCAN = SUITE

MUTANTS = [
    ("TR100 a SECOND production file hashes something, so the SPA has two hashing primitives - AC1's upper bound",
     TOKEN, "export function clearAccessToken(): void {\n  held = null;",
     "export function clearAccessToken(): void {\n"
     "  void crypto.subtle.digest('SHA-256', new Uint8Array());\n  held = null;", "own"),

    ("TR101 pkce.ts STOPS calling subtle.digest, so the scan reports ZERO callers - AC1's LOWER bound, "
     "which an upper bound alone cannot hold because zero is not more than one",
     PKCE, DIGEST, "  const digest = new TextEncoder().encode(verifier);", "own"),

    ("TR102 the one digest switches to SHA-1, the algorithm only a breach-range lookup needs - AC2",
     PKCE, DIGEST,
     "  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(verifier));", "own"),

    ("TR103 the isValidCodeVerifier guard is deleted, so the only hashing primitive accepts a password - AC3",
     PKCE, GUARD, "  if (false) {\n", "own"),

    ("TR104 a real range lookup via navigator.sendBeacon in the change-password screen - AC5 AND AC6",
     SCREEN, SUBMIT,
     "    navigator.sendBeacon('https://api.pwnedpasswords.com/range/ABCDE', currentPassword);\n"
     + SUBMIT, "own"),

    ("TR105 the same lookup via new Image().src - the channel the lint ban deliberately does NOT cover",
     SCREEN, SUBMIT,
     "    new Image().src = 'https://api.pwnedpasswords.com/range/' + currentPassword;\n" + SUBMIT, "own"),

    # ITS FIRST VERSION MEASURED NOTHING OF THIS TASK'S. It added `params: { query: ... }` to the existing
    # POST, and `openapi-fetch` DROPS query params a path does not declare - so the password never reached
    # the URL, AC7 never fired, and the row scored KILLED/inherited off T55's suite and the census. A kill
    # outside this task's files is not evidence for a claim inside them. The password now goes into the
    # PATH, which the client passes through literally, so the URL really does carry it.
    ("TR106 the password is appended to the request PATH, percent-encoded - AC7, and it dies only if the "
     "check DECODES (T53's miss)",
     SCREEN, "      .POST('/accounts/me/password', {",
     "      .POST(('/accounts/me/password?p=' + encodeURIComponent(currentPassword)) as never, {", "own"),

    ("TR107 the cited case is RENAMED, so AC8's citation of the transport ban must fire",
     LINTSUITE, "bans exactly the four transports", "bans the transports", "own"),

    ("TR108 the generated-client path extraction matches single quotes and returns EMPTY - AC6's lower "
     "bound, and the bug that actually happened in phase 6",
     SUITE, 'matchAll(/^\\s*"(\\/[^"]*)":/gm)', "matchAll(/^\\s*'(\\/[^']*)':/gm)", "own"),

    ("TR109 a forbidden needle is planted in a COMMENT - DECLARED SURVIVOR, because the scan strips "
     "comments and a needle in prose is not a violation",
     APPSHELL, " * `data-testid` stays HERE",
     " * navigator.sendBeacon and new Image() and document.write - all in prose.\n * `data-testid` stays HERE",
     "survivor"),

    ("TR110 the same needle planted in CODE in the same file - TR109's other half, and it must kill",
     APPSHELL, "export function AppShell({ children }: { children?: ReactNode }) {",
     "export function AppShell({ children }: { children?: ReactNode }) {\n"
     "  if (false) document.write('x');", "own"),

    # TR112/TR113 EXIST BECAUSE THE FIRST RUN'S COVERAGE AUDIT FOUND THEM MISSING, not because the plan
    # asked for them. TR106 mutates the change-password screen only, so of AC7's three arms exactly one was
    # measured; the registration and reset arms died to the CANARY alone. A canary kill is not a
    # measurement (T55's lesson, and it applies to the task that learned it): the canary breaks the
    # recorder, so it kills every behavioural case whatever the screen does. The question is always whether
    # a TARGETED row kills a case, never whether any row does.
    ("TR112 the password is appended to the REGISTRATION path, percent-encoded - AC7's first arm, which "
     "the canary alone had been holding",
     REGISTER, ".POST('/accounts', {",
     ".POST(('/accounts?p=' + encodeURIComponent(password)) as never, {", "own"),

    ("TR113 the password is appended to the RESET path, percent-encoded - AC7's second arm, same",
     RESET, ".POST('/accounts/password-reset', {",
     ".POST(('/accounts/password-reset?p=' + encodeURIComponent(password)) as never, {", "own"),

    # ---- PHASE 10: the rows that prove phase 9's widening is real -------------------------------------
    # Without TR115 the widening is a claim. 29 cases passed the moment SCAN_ROOTS grew, which proves
    # only that the lib is CLEAN - not that anything would notice if it stopped being.
    ("TR115 a real range lookup via sendBeacon in the SHARED api-client, which the suite could not see "
     "before phase 9 - the whole point of the widening",
     APICLIENT, "export function createAuthClient() {",
     "export function createAuthClient() {\n"
     "  navigator.sendBeacon('https://api.pwnedpasswords.com/range/ABCDE', 'x');", "own"),

    ("TR116 SCAN_ROOTS narrows back to frontend/src alone - the regression phase 9 fixed, and the row "
     "that stops it returning silently",
     SUITE, "  [join(repoRoot, 'libs/ts/api-client/src'), 'api-client/'],", "", "own"),

    ("TR117 a second inline script in index.html - the channel AC5's `<script` needle cannot judge, "
     "because the module entry is itself a script tag",
     INDEXHTML, '    <script type="module" src="/src/main.tsx"></script>',
     '    <script type="module" src="/src/main.tsx"></script>\n'
     '    <script>navigator.sendBeacon("https://api.pwnedpasswords.com/range/ABCDE");</script>', "own"),

    # PHASE 12. AC5c exists because deleting a channel left the suite green at 28 passed; TR118 is what
    # turns that fix into a measurement.
    #
    # ITS FIRST VERSION DELETED THE ENTRY and scored BROKEN at "2267 of 2268 ran" - because the list feeds
    # `it.each`, so removing an element removes a TEST ROW and the run is no longer comparable. That is
    # T42's lesson in its own words: a mutant on a list feeding it.each must RENAME, not delete. Renaming
    # keeps the row count at ten and still falsifies the pinned labels, which is the claim under test.
    ("TR118 one channel is RENAMED in the FORBIDDEN list - the list AC5c pins, where before the audit a "
     "row and its own control vanished together",
     # The trailing comma is load-bearing: AC5c's own comment QUOTES this entry to explain what the audit
     # deleted, so the bare text appears twice and the harness refused the row for an ambiguous anchor.
     # Only the live list entry is followed by a comma.
     SUITE, "['a socket', /\\bWebSocket\\b/],", "['a websocket', /\\bWebSocket\\b/],", "own"),

    # PHASE 13. The last open question about coverage: AC5c pins the LABELS and the length, not the
    # REGEXES - so could a channel's pattern be broken while its label and the count stayed? The control
    # "each needle catches a real lookup written that way" asserts every pattern matches at least one
    # sample violation, which should catch exactly that. TR119 proves it does, and so proves the seven
    # channel rows with no mutant of their own are held by a CHAIN rather than left vacuous.
    ("TR119 one channel's PATTERN is broken while its label and the list length stay intact - the gap "
     "AC5c cannot see, and the control that should",
     SUITE, "['a server-sent-events stream', /\\bEventSource\\b/]",
     "['a server-sent-events stream', /\\bEventSourceZZZ\\b/]", "own"),

    ("TR114 CANARY the recorder records nothing, so AC6/AC7 become negatives over an empty list",
     SUITE, "    sent.push({ url: request.url, body: await request.clone().text() });",
     "    void request;", "own"),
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
                  "PKCE", "SCREEN", "APPSHELL", "TOKEN", "SUITE", "LINTSUITE", "REGISTER", "RESET", "APICLIENT", "INDEXHTML"):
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
