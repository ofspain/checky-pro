"""T59 mutation harness - R30 clause 2 + L4: bad, expired and used tokens render one outcome.
TWENTY-NINTH COPY of the machinery (OQ-T32-4). Thirteen rows: twelve regressions and a canary.

IT REVERTS WITH `git checkout`. COMMIT YOUR TESTS FIRST.
REVERT_PATHS INCLUDES THE CONTRACT.

EVERY ANCHOR WAS READ OUT OF ITS TARGET, NOT TYPED, and the preflight asserts a single match for each.
T58's contract row took four attempts: a 2-match anchor on two byte-identical `responses:` blocks, a
guessed indentation that matched 0 times, a quote-swap that corrupted the literal it was fixing, and a
folded block scalar where the string did not exist contiguously.

ROWS ARE MIRRORED ACROSS BOTH SURFACES FROM THE START. T58's first pass scored 10/10 and covered 12 of 23
cases, because every row aimed at one surface left its twin riding on the first's reputation.

TR-T59-12 IS THE ROW PHASE 6 HAD TO MAKE POSSIBLE. It flips a `SURFACES` row's `canReadError`, which must
fail AC4's asymmetry claim. In the suite's first draft `arrive()` branched on that same field to decide
whether to submit, so this mutant would have changed how the driver DRIVES and broken the instrument
instead of failing the claim. A `trigger` field now carries that job: correlated fixture fields are a
latent misattribution.
"""



import os
import re
import signal
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[5]
FRONTEND = REPO / "frontend"
VERIFY = "frontend/src/features/account/VerifyScreen.tsx"
RESET = "frontend/src/features/account/PasswordResetScreen.tsx"
SUITE = "frontend/src/features/account/identityErrorsIdenticalAcrossTokenStates.test.tsx"
VSUITE = "frontend/src/features/account/verifyFailureShowsOneUniformMessage.test.tsx"
T58SUITE = "frontend/src/features/account/accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx"
CONTRACT = "contracts/api/auth.yaml"
RSUITE = "frontend/src/features/account/passwordResetFailureUsesSameUniformMessage.test.tsx"

REVERT_PATHS = ["frontend/src", "contracts/api/auth.yaml"]

CITED = "frontend/src/features/account/verifyFailureShowsOneUniformMessage.test.tsx"

OWN_TESTS = [
    "src/features/account/identityErrorsIdenticalAcrossTokenStates.test.tsx",
]

CANARIES = {"TR-T59-13"}
UNFALSIFIABLE = set()

FILES = []
KNOWN_ENVIRONMENTAL_FAILURES = {"src/auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx"}
EXPECTED_BASELINE_FAILURES = 0  # of 2335

SCAN = SUITE

MUTANTS = [
    ('TR-T59-1 VERIFY branches on the token state in the body - must kill AC1 and AC4',
     VERIFY, ".then(({ response }) => {\n        setStatus(response.ok ? 'success' : 'failure');\n      }, () => {",
     ".then(({ response, error }) => {\n        const leaked = JSON.stringify(error ?? {});\n        setStatus(response.ok ? 'success' : (leaked.includes('expired') ? 'idle' : 'failure'));\n      }, () => {", "own"),
    ("TR-T59-2 RESET branches on the token state - TR-T59-1's mirror, without which reset rides on verify's reputation",
     RESET, ".then(({ response }) => setStatus(response.ok ? 'success' : 'failure'), () => setStatus('failure'));",
     ".then(({ response, error }) => setStatus(response.ok ? 'success'\n      : (JSON.stringify(error ?? {}).includes('expired') ? 'idle' : 'failure')),\n      () => setStatus('failure'));", "own"),
    ('TR-T59-3 VERIFY defers its failure behind a timer, which L4 forbids outright',
     VERIFY, ".then(({ response }) => {\n        setStatus(response.ok ? 'success' : 'failure');\n      }, () => {",
     ".then(({ response }) => {\n        setTimeout(() => setStatus(response.ok ? 'success' : 'failure'), 100);\n      }, () => {", "own"),
    ("TR-T59-4 RESET defers its failure behind a timer - TR-T59-3's mirror",
     RESET, ".then(({ response }) => setStatus(response.ok ? 'success' : 'failure'), () => setStatus('failure'));",
     ".then(({ response }) => setTimeout(\n      () => setStatus(response.ok ? 'success' : 'failure'), 100), () => setStatus('failure'));", "own"),
    ("TR-T59-5 a TOKEN_STATES row is RENAMED (deleting would remove an it.each row and score BROKEN, T57's TR118)",
     SUITE, "{ state: 'used', status: 409, detail: 'That link has already been used' },",
     "{ state: 'consumed', status: 409, detail: 'That link has already been used' },", "own"),
    ("TR-T59-6 the third fixture's sentence equals the second's, collapsing the distinctness gate every equivalence depends on",
     SUITE, "detail: 'That link has already been used' },",
     "detail: 'That link has expired' },", "own"),
    ("TR-T59-7 AC5's SAMENESS half: the style collector stops reporting the class attribute",
     SUITE, "    for (const attribute of ['class', 'style']) {",
     "    for (const attribute of ['style']) {", "own"),
    ("TR-T59-8 AC5's NON-EMPTINESS half: the collector returns nothing, which three empty lists make perfectly identical",
     SUITE, "  return { text: container.textContent ?? '', pathname, shape, styles, sent: [...sent] };",
     "  return { text: container.textContent ?? '', pathname, shape, styles: [], sent: [...sent] };", "own"),
    ("TR-T59-9 VERIFY keys on the status number instead of response.ok - must kill AC4's POSITIVE assertion, the one that stops a deleted branch satisfying every forbidden-read check",
     VERIFY, "setStatus(response.ok ? 'success' : 'failure');",
     "setStatus(response.status === 204 ? 'success' : 'failure');", "own"),
    ("TR-T59-10 a SURFACES row's canReadError is flipped, so the recorded asymmetry no longer matches auth.yaml - must kill AC4's asymmetry case and NOT the driver",
     SUITE, "    canReadError: false,\n    trigger: 'mount',",
     "    canReadError: true,\n    trigger: 'mount',", "own"),
    ('TR-T59-11 the cited verify uniform-failure assertion is renamed - must kill AC7',
     VSUITE, 'shows the same failure for a tokenless link',
     'shows the same failure for a link with no token', "own"),
    ("TR-T59-12 T58's boundary case is renamed - must kill AC8, so the R30 split stays pinned from both sides",
     T58SUITE, 'drives neither token-state surface, because those are T59',
     'drives neither token-state surface (T59 owns them)', "own"),
    ('TR-T59-14 verify-email gains a 400 carrying ProblemDetail - the row AC3a\'s whole premise rests on, '
     'because response.ok is that endpoint\'s ENTIRE defence',
     CONTRACT, "      responses:\n        '204':\n          description: Email verified",
     "      responses:\n        '204':\n          description: Email verified\n        '400':\n          description: Token rejected.\n          content:\n            application/problem+json:\n              schema:\n                $ref: '#/components/schemas/ProblemDetail'", "own"),

    ('TR-T59-15 the ProblemDetail enum gains a token-shaped third value - must kill AC3b',
     CONTRACT, '        - https://checky.pro/problems/current-password-mismatch',
     '        - https://checky.pro/problems/current-password-mismatch\n        - https://checky.pro/problems/token-expired', "own"),

    ('TR-T59-16 the cited RESET problem-document assertion is renamed - TR-T59-11\'s mirror, and the '
     'closest neighbour to AC1\'s leak check',
     RSUITE, 'shows none of the server problem document',
     'shows no part of the server problem document', "own"),

    ('TR-T59-17 VERIFY RENDERS the server sentence beside its own copy - the T56-shaped leak, and the '
     'regression AC1\'s leak check exists for. TR-T59-1 only made the screen BRANCH on the body; nothing '
     'made it SHOW the body, so the two leak cases were unmeasured behind a 15/15 score.',
     VERIFY, ".then(({ response }) => {\n        setStatus(response.ok ? 'success' : 'failure');\n      }, () => {\n        setStatus('failure');\n      });\n  }, [params]);\n\n  return (\n    <Screen>\n      <Heading ref={headingRef}>{t('verify.heading')}</Heading>\n      <StatusRegion>\n        {status === 'success' ? t('verify.success') : null}\n        {status === 'failure' ? t('verify.failureMessage') : null}",
     ".then(({ response, error }) => {\n        (globalThis as Record<string, unknown>).__leak = (error as { detail?: string } | undefined)?.detail ?? '';\n        setStatus(response.ok ? 'success' : 'failure');\n      }, () => {\n        setStatus('failure');\n      });\n  }, [params]);\n\n  return (\n    <Screen>\n      <Heading ref={headingRef}>{t('verify.heading')}</Heading>\n      <StatusRegion>\n        {status === 'success' ? t('verify.success') : null}\n        {status === 'failure' ? `${t('verify.failureMessage')} ${String((globalThis as Record<string, unknown>).__leak ?? '')}` : null}", "own"),

    ('TR-T59-18 RESET renders the server sentence - TR-T59-17\'s mirror, and the surface where the '
     'restraint is the SCREEN\'s rather than the contract\'s',
     RESET, ".then(({ response }) => setStatus(response.ok ? 'success' : 'failure'), () => setStatus('failure'));\n  }\n\n  return (\n    <Screen>\n      <Heading ref={headingRef}>{t('passwordReset.heading')}</Heading>\n      {status === 'success' ? (\n        <>\n          <Text>{t('passwordReset.success')}</Text>\n          <TextLink to={`/${SIGN_IN_PATH}`}>{t('passwordReset.successAction')}</TextLink>\n        </>\n      ) : status === 'failure' ? (\n        <>\n          <Text>{t('passwordReset.failureMessage')}</Text>",
     ".then(({ response, error }) => { (globalThis as Record<string, unknown>).__leak = (error as { detail?: string } | undefined)?.detail ?? ''; setStatus(response.ok ? 'success' : 'failure'); }, () => setStatus('failure'));\n  }\n\n  return (\n    <Screen>\n      <Heading ref={headingRef}>{t('passwordReset.heading')}</Heading>\n      {status === 'success' ? (\n        <>\n          <Text>{t('passwordReset.success')}</Text>\n          <TextLink to={`/${SIGN_IN_PATH}`}>{t('passwordReset.successAction')}</TextLink>\n        </>\n      ) : status === 'failure' ? (\n        <>\n          <Text>{`${t('passwordReset.failureMessage')} ${String((globalThis as Record<string, unknown>).__leak ?? '')}`}</Text>", "own"),

    ('TR-T59-19 AC6\'s control renders immediately, so it stops proving the clock-at-zero assertion can '
     'fail at all',
     SUITE, "    const timer = setTimeout(() => setText('late'), 100);",
     "    const timer = setTimeout(() => setText('late'), 0);\n    setText('late');", "own"),

    ('TR-T59-20 a CITED endpoint assertion is renamed - must kill the citation case Phase 9 wrote in '
     'place of a behavioural duplicate, which is the whole point of citing rather than re-proving',
     CITED, "expect(sent[0]!.path).toBe('/accounts/verify-email');",
     "expect(sent[0]!.path).toBe('/accounts/verify-email-renamed');", "own"),

    ('TR-T59-21 the transport stops recording posted paths, so AC1\'s equivalence compares three '
     'identical EMPTY lists - the vacuity that killed T58\'s AC5 and AC1, in a new field',
     SUITE, '    sent.push(new URL(request.url).pathname);',
     '    void request;', "own"),

    ('TR-T59-13 CANARY every reply answers a 200, so no surface reaches a failure - and three identical SUCCESSES are still identical, which is why AC1 asserts arrival in the same case',
     SUITE, "  { status: fixture.status, headers: { 'Content-Type': 'application/problem+json' } },",
     "  { status: 200, headers: { 'Content-Type': 'application/problem+json' } },", "own"),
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
                  "VERIFY", "RESET", "SUITE", "VSUITE", "RSUITE", "T58SUITE", "CONTRACT", "CITED"):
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
