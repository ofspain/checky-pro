"""T74 mutation harness - R24's first half: a refused API-key creation shows fixed copy.

THIRTY-EIGHTH COPY of the machinery (OQ-T32-4). Machinery below `as_tuple` is byte-identical to T73's.

IT REVERTS WITH `git checkout`. COMMIT YOUR TESTS FIRST.
REVERT_PATHS IS `frontend/src` ONLY - no contract and no spec mutation.

WHAT THIS HARNESS IS AIMED AT. The server cannot say why it refused (measured: one 403 for three account
states), so the regressions that matter are the screen pretending it knows, the copy drifting into a
cause, the enrollment copy appearing where it cannot help, and the 201's live key leaking:

  - THE COPY CLAIMS A CAUSE, OR DROPS THE MERCHANT HALF (Kimi's Phase 3 copy). TR-T74-4, -5.
  - THE ENROLLMENT COPY WHERE IT CANNOT HELP: on every failure, or on the local refusal (Kimi's merged
    state). TR-T74-3, -18.
  - THE NAME JUDGED DIFFERENTLY FROM THE SERVER: trimmed, unchecked, off by one, counted in code points.
    TR-T74-10 to -13.
  - A SECOND KEY: the ref guard removed. TR-T74-14.
  - THE KEY HELD: written to storage, parsed instead of streamed. TR-T74-16, -17.

EVERY ANCHOR WAS READ OUT OF ITS TARGET WITH grep, NOT TYPED, and `preflight()` asserts a single match.
"""

import os
import re
import signal
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[5]
FRONTEND = REPO / "frontend"

SCREEN = "frontend/src/features/api-keys/ApiKeysScreen.tsx"
CATALOGUE = "frontend/src/i18n/catalogue.ts"
SUITE = "frontend/src/features/api-keys/apiKeyCreationRejectedWithoutMfaShowsFixedCopy.test.tsx"
ROUTES = "frontend/src/app/routes.tsx"

REVERT_PATHS = ["frontend/src"]

OWN_TESTS = [
    "src/features/api-keys/apiKeyCreationRejectedWithoutMfaShowsFixedCopy.test.tsx",
]

CANARIES = {"TR-T74-1"}
UNFALSIFIABLE = set()

FILES = []
KNOWN_ENVIRONMENTAL_FAILURES = set()
EXPECTED_BASELINE_FAILURES = 0  # of 2697

MUTANTS = [
    ("TR-T74-1 CANARY: the form never renders, so every case's driver probe must fail before any negative "
     "claim about the screen can pass for free",
     SCREEN, "      {status === 'created' ? null : (", "      {true ? null : (", "own"),

    # --- THE 403 AND ITS COPY (AC3, AC4) ------------------------------------------------------------
    ("TR-T74-2 the 403 is read as an ordinary failure, so R24's copy never appears",
     SCREEN, "else setStatus(response.status === 403 ? 'rejected' : 'failed');", "else setStatus('failed');", "own"),
    ("TR-T74-3 every non-201 shows the enrollment copy, including a suspended account's 409",
     SCREEN, "else setStatus(response.status === 403 ? 'rejected' : 'failed');", "else setStatus('rejected');", "own"),
    ("TR-T74-4 the copy claims the cause, reading B: false for a USER who already has two-factor",
     CATALOGUE, "    requirementMessage: 'API keys are available to merchant accounts with two-factor authentication turned on.',",
     "    requirementMessage: 'Turn on two-factor authentication first.',", "own"),
    ("TR-T74-5 Kimi's Phase 3 copy: it drops the merchant requirement, so a USER with two-factor is sent to "
     "set up what they have",
     CATALOGUE, "    requirementMessage: 'API keys are available to merchant accounts with two-factor authentication turned on.',",
     "    requirementMessage: 'API keys need two-factor authentication on this account.',", "own"),
    ("TR-T74-6 the generic line advises retrying, which a suspended account cannot do",
     CATALOGUE, "    failureMessage: 'The API key could not be created.',",
     "    failureMessage: 'The API key could not be created. Try again later.',", "own"),
    ("TR-T74-7 the link to enrollment is gone, so the copy directs nowhere",
     SCREEN, "        ? <TextLink to={`/${MFA_PATH}`}>{t('apiKeys.requirementAction')}</TextLink>",
     "        ? null", "own"),
    ("TR-T74-8 the link goes to the wrong screen",
     SCREEN, "<TextLink to={`/${MFA_PATH}`}>", "<TextLink to={`/account`}>", "own"),
    ("TR-T74-9 the requirement renders OUTSIDE the live region, so it is shown but not announced",
     SCREEN,
     ("        {status === 'rejected' ? <Text>{t('apiKeys.requirementMessage')}</Text> : null}\n",
      "      {status === 'rejected'\n        ? <TextLink"),
     ("",
      "      {status === 'rejected' ? <Text>{t('apiKeys.requirementMessage')}</Text> : null}\n"
      "      {status === 'rejected'\n        ? <TextLink"), "own"),

    # --- THE NAME (AC2) -----------------------------------------------------------------------------
    ("TR-T74-10 the name is trimmed before sending, though the server keeps padding (measured)",
     SCREEN, "{ body: { name }, parseAs: 'stream' }", "{ body: { name: name.trim() }, parseAs: 'stream' }", "own"),
    ("TR-T74-11 the blank check is gone, so an empty name goes to the server",
     SCREEN, "    if (name.trim() === '' || name.length > MAX_NAME_LENGTH) {",
     "    if (name.length > MAX_NAME_LENGTH) {", "own"),
    ("TR-T74-12 the length check is off by one, so a 100-unit name the server accepts is refused",
     SCREEN, "    if (name.trim() === '' || name.length > MAX_NAME_LENGTH) {",
     "    if (name.trim() === '' || name.length >= MAX_NAME_LENGTH) {", "own"),
    ("TR-T74-13 length counted in code points, so sixty two-unit emoji (refused by the server) are sent",
     SCREEN, "    if (name.trim() === '' || name.length > MAX_NAME_LENGTH) {",
     "    if (name.trim() === '' || [...name].length > MAX_NAME_LENGTH) {", "own"),
    ("TR-T74-14 the ref guard is gone, so two quick submits create two live keys",
     SCREEN, "    if (creating.current) return;\n", "", "own"),

    # --- THE 201 (AC6) -------------------------------------------------------------------------------
    ("TR-T74-15 the 201 is not recognised, so the form stays and the visitor believes nothing happened",
     SCREEN, "        if (response.status === 201) setStatus('created');",
     "        if (response.status === 299) setStatus('created');", "own"),
    ("TR-T74-16 the 201 body is written to sessionStorage, which keeps a live credential past the tab's "
     "intent. The source never names `plaintextKey`, so only the behavioural search can see it",
     SCREEN, "        if (response.status === 201) setStatus('created');",
     "        if (response.status === 201) { void response.text().then((b) => sessionStorage.setItem('k', b)); "
     "setStatus('created'); }", "own"),
    ("TR-T74-17 the reply is parsed instead of streamed, so the client holds the key's JSON",
     SCREEN, "{ body: { name }, parseAs: 'stream' }", "{ body: { name } }", "own"),

    # --- THE OTHER ARMS (AC5) ------------------------------------------------------------------------
    ("TR-T74-18 Kimi's merged state: the local refusal shows the enrollment copy",
     SCREEN, "      setStatus('invalid');", "      setStatus('rejected');", "own"),
    ("TR-T74-19 a transport failure leaves the form silent",
     SCREEN, "        creating.current = false;\n        setStatus('failed');",
     "        creating.current = false;\n        setStatus('idle');", "own"),

    # --- THE SCREEN AND ITS WORDS (AC1, AC7) -------------------------------------------------------
    ("TR-T74-20 the screen is not attached, so /app/api-keys renders nothing",
     ROUTES, "              if (path === API_KEYS_PATH) return { path, element: <ApiKeysScreen /> };\n", "", "own"),
    ("TR-T74-21 the path moves in the route set",
     ROUTES, "  MFA_PATH,\n  API_KEYS_PATH,\n", "  API_KEYS_PATH,\n  MFA_PATH,\n", "own"),
    ("TR-T74-22 a bare element in the screen, outside the primitives",
     SCREEN, "        {status === 'failed' ? <Text>{t('apiKeys.failureMessage')}</Text> : null}",
     "        {status === 'failed' ? <p>{t('apiKeys.failureMessage')}</p> : null}", "own"),
    ("TR-T74-23 a key chosen inside t(), invisible to every catalogue scan",
     SCREEN, "<Text id=\"api-keys-name-invalid\">{t('apiKeys.nameTooLong')}</Text>",
     "<Text id=\"api-keys-name-invalid\">{t(name ? 'apiKeys.nameTooLong' : 'apiKeys.nameTooLong')}</Text>", "own"),
    ("TR-T74-24 a catalogue key nothing renders",
     CATALOGUE, "    failureMessage: 'The API key could not be created.',\n",
     "    failureMessage: 'The API key could not be created.',\n    unused: 'Unused.',\n", "own"),

    # --- THE INSTRUMENTS ---------------------------------------------------------------------------
    ("TR-T74-25 the cause scan drops `because`",
     SUITE, "  String.raw`\\bbecause\\b`,\n", "", "own"),
    ("TR-T74-26 the 403 fixture's title drifts from the measured one",
     SUITE, "title: 'Not authorized to perform this action',\n});",
     "title: 'Forbidden',\n});", "own"),
    ("TR-T74-27 the T76 citation names a verification that tasks.md does not",
     SUITE, "[76, 'apiKeyNotRedisplayedAfterDismiss'],", "[76, 'apiKeyNotRedisplayed'],", "own"),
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

# ---------------------------------------------------------------------------------------------------------
# THE ROWS THE PER-CASE AUDIT DEMANDED. Pass 1: 26/26 killed, and every case killed something - but AC1's
# render case died only when the route was removed, and AC3's "renders neither title" half had never met a
# mutant that renders a title. Tagged GAP.
# ---------------------------------------------------------------------------------------------------------
MUTANTS += [
    ("TR-T74-28 GAP the name field's label is no longer associated with its input",
     "frontend/src/app/ui/TextField.tsx",
     '<label htmlFor={id} className="text-step-0 font-medium text-text">',
     '<label className="text-step-0 font-medium text-text">', "own"),
    ("TR-T74-29 GAP the copy echoes the server's measured title before the requirement",
     CATALOGUE, "    requirementMessage: 'API keys are available to merchant accounts with two-factor authentication turned on.',",
     "    requirementMessage: 'Not authorized to perform this action. API keys are available to merchant accounts "
     "with two-factor authentication turned on.',", "own"),
]

# ---------------------------------------------------------------------------------------------------------
# THE ROWS PHASE 10 DEMANDED. AC6 searches five places for the key - text, attributes, storage, URL and the
# console - and only storage had ever met a mutant (TR-T74-16). A search no row has exercised is a search
# nobody knows can fire. Tagged PH10.
# ---------------------------------------------------------------------------------------------------------
MUTANTS += [
    ("TR-T74-30 PH10 the 201 body is logged to the console, which agents.md:82 forbids for an API key",
     SCREEN, "        if (response.status === 201) setStatus('created');",
     "        if (response.status === 201) { void response.text().then((b) => console.info(b)); "
     "setStatus('created'); }", "own"),
    ("TR-T74-31 PH10 the 201 body is put in the URL, where history and referrers keep it",
     SCREEN, "        if (response.status === 201) setStatus('created');",
     "        if (response.status === 201) { void response.text().then((b) => navigate(`?k=${encodeURIComponent(b)}`)); "
     "setStatus('created'); }", "own"),
]

if __name__ == "__main__":
    sys.exit(main())
