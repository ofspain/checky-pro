"""T75 mutation harness - R24's success clause: the API key shown once, with copy and acknowledgement.

THIRTY-NINTH COPY of the machinery (OQ-T32-4). Machinery below `as_tuple` is byte-identical to T74's.

IT REVERTS WITH `git checkout`. COMMIT YOUR TESTS FIRST.
REVERT_PATHS IS `frontend/src` ONLY.

WHAT THIS HARNESS IS AIMED AT. The key is a live credential the visitor sees once, so the regressions that
matter are: it shown twice or unreadably (proportional face, Kimi's role="img"); the copy handing over
something else, or lying about the outcome, or reporting on a newer key; the gate removed or pre-ticked; a
second key inheriting the first's state; the key leaking; and a created key reported as a failure.

THE RESETS ARE DONE TWICE, ON CREATE AND ON DISMISS, so removing one is invisible (the form is hidden on
'created', so no create happens without a dismiss first). Rows mutate BOTH halves together; the single-half
rows are tagged EQUIV and expected to SURVIVE - run apart, `python3 ... EQUIV`.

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
KEYTEXT = "frontend/src/app/ui/KeyText.tsx"
SUITE = "frontend/src/features/api-keys/apiKeyIsShownExactlyOnceWithAcknowledgement.test.tsx"

REVERT_PATHS = ["frontend/src"]

OWN_TESTS = [
    "src/features/api-keys/apiKeyIsShownExactlyOnceWithAcknowledgement.test.tsx",
]

CANARIES = {"TR-T75-1"}
UNFALSIFIABLE = set()

FILES = []
KNOWN_ENVIRONMENTAL_FAILURES = set()
EXPECTED_BASELINE_FAILURES = 0  # of 2715

CREATE_RESETS = "    creating.current = true;\n    generation.current += 1;\n    setCreatedKey('');\n    setCopyOutcome('untried');\n    setAcknowledged(false);\n"
DISMISS_RESETS = "  function dismiss(): void {\n    generation.current += 1;\n    setCreatedKey('');\n    setCopyOutcome('untried');\n    setAcknowledged(false);\n    setName('');\n"
KEY_LINE = '          <KeyText aria-describedby="api-keys-key-warning">{createdKey}</KeyText>\n'
WARNING_LINE = "          <Text id=\"api-keys-key-warning\">{t('apiKeys.keyWarning')}</Text>\n"
SET_KEY = "          setCreatedKey(keyFrom(body));\n"

MUTANTS = [
    ("TR-T75-1 CANARY: the key view never renders, so every driver probe must fail first",
     SCREEN, "      {showingKey ? (", "      {false ? (", "own"),

    # --- AC1 the key, once, readable ------------------------------------------------------------------
    ("TR-T75-2 the key rendered twice", SCREEN, KEY_LINE, KEY_LINE + KEY_LINE, "own"),
    ("TR-T75-3 the key in proportional Text, where l/I/1 and 0/O cannot be told apart",
     SCREEN, KEY_LINE, "          <Text>{createdKey}</Text>\n", "own"),
    ("TR-T75-4 KeyText loses font-mono", KEYTEXT, "break-all font-mono text-step-0", "break-all text-step-0", "own"),
    ("TR-T75-5 KeyText loses break-all, so 65 unbroken characters overflow a phone",
     KEYTEXT, "mb-4 break-all font-mono", "mb-4 font-mono", "own"),
    ("TR-T75-6 Kimi's Phase 3 primitive: role=img with a label, which a screen reader reads INSTEAD of the key",
     KEYTEXT, "<p ref={ref} aria-describedby={describedBy}",
     "<p ref={ref} role=\"img\" aria-label=\"API key\" aria-describedby={describedBy}", "own"),
    ("TR-T75-7 the key is not described by the warning",
     SCREEN, KEY_LINE, "          <KeyText>{createdKey}</KeyText>\n", "own"),
    ("TR-T75-8 the warning comes after the key", SCREEN, WARNING_LINE + KEY_LINE, KEY_LINE + WARNING_LINE, "own"),
    ("TR-T75-9 the checkbox is not described by the warning",
     SCREEN, "            onChange={setAcknowledged}\n            aria-describedby=\"api-keys-key-warning\"\n",
     "            onChange={setAcknowledged}\n", "own"),
    ("TR-T75-10 GAP focus is not placed on the heading after the 201 (pass 1 SURVIVED: a bare .click() "
     "moves no focus, so the heading kept the focus it took on mount)",
     SCREEN, "if (status === 'idle' || status === 'created') headingRef", "if (status === 'idle') headingRef", "own"),

    # --- AC2 the copy -----------------------------------------------------------------------------------
    ("TR-T75-11 the copy hands over a truncated key", SCREEN, "writeText(createdKey)", "writeText(createdKey.slice(0, 64))", "own"),
    ("TR-T75-12 the copy writes twice", SCREEN, "    void clipboard.writeText(createdKey).then(",
     "    void clipboard.writeText(createdKey);\n    void clipboard.writeText(createdKey).then(", "own"),
    ("TR-T75-13 no clipboard is silent",
     SCREEN, "    if (clipboard === undefined) {\n      setCopyOutcome('failed');",
     "    if (clipboard === undefined) {\n      setCopyOutcome('untried');", "own"),
    ("TR-T75-14 a refused write is reported as copied",
     SCREEN, "() => { if (generation.current === issued) setCopyOutcome('failed'); },",
     "() => { if (generation.current === issued) setCopyOutcome('copied'); },", "own"),
    ("TR-T75-15 the generation guard is gone, so a late write reports on the NEW key",
     SCREEN, "() => { if (generation.current === issued) setCopyOutcome('copied'); },",
     "() => { setCopyOutcome('copied'); },", "own"),
    ("TR-T75-16 the copy outcome is shown but not announced: rendered outside the live region",
     SCREEN,
     ("        {showingKey && copyOutcome === 'copied' ? <Text>{t('apiKeys.copiedMessage')}</Text> : null}\n",
      "      </StatusRegion>\n"),
     ("", "      </StatusRegion>\n      {showingKey && copyOutcome === 'copied' ? <Text>{t('apiKeys.copiedMessage')}</Text> : null}\n"),
     "own"),

    # --- AC3 the gate ------------------------------------------------------------------------------------
    ("TR-T75-17 the acknowledgement starts ticked AND create does not reset it (pass 1 mutated the initial "
     "state alone, which create's reset hides: moved to EQUIV as TR-T75-35)",
     SCREEN, ("const [acknowledged, setAcknowledged] = useState(false);", CREATE_RESETS),
     ("const [acknowledged, setAcknowledged] = useState(true);", CREATE_RESETS.replace("    setAcknowledged(false);\n", "")),
     "own"),
    ("TR-T75-18 the dismiss is offered without the acknowledgement",
     SCREEN, "{acknowledged ? <ActionButton onClick={dismiss}>", "{true ? <ActionButton onClick={dismiss}>", "own"),

    # --- AC4 the next key starts clean (both halves of each reset) --------------------------------------
    ("TR-T75-19 the acknowledgement is reset neither on create nor on dismiss",
     SCREEN, (CREATE_RESETS, DISMISS_RESETS),
     (CREATE_RESETS.replace("    setAcknowledged(false);\n", ""), DISMISS_RESETS.replace("    setAcknowledged(false);\n", "")), "own"),
    ("TR-T75-20 the copy outcome is reset neither on create nor on dismiss",
     SCREEN, (CREATE_RESETS, DISMISS_RESETS),
     (CREATE_RESETS.replace("    setCopyOutcome('untried');\n", ""), DISMISS_RESETS.replace("    setCopyOutcome('untried');\n", "")), "own"),
    ("TR-T75-21 dismiss keeps the old name", SCREEN, "    setName('');\n    setStatus('idle');", "    setStatus('idle');", "own"),
    ("TR-T75-22 dismiss does not leave the key view",
     SCREEN, "    setName('');\n    setStatus('idle');", "    setName('');", "own"),

    # --- AC5 leaks -----------------------------------------------------------------------------------------
    ("TR-T75-23 the key is written to sessionStorage", SCREEN, SET_KEY,
     "          sessionStorage.setItem('k', keyFrom(body));\n" + SET_KEY, "own"),
    ("TR-T75-24 the key is logged, which agents.md:82 forbids", SCREEN, SET_KEY,
     "          console.debug(keyFrom(body));\n" + SET_KEY, "own"),
    ("TR-T75-25 the key reaches an attribute",
     SCREEN, "            onChange={setAcknowledged}\n            aria-describedby=\"api-keys-key-warning\"\n",
     "            onChange={setAcknowledged}\n            aria-describedby={`api-keys-key-warning ${createdKey}`}\n", "own"),

    # --- AC6 the unreadable 201 ---------------------------------------------------------------------------
    ("TR-T75-26 a non-string plaintextKey is rendered", SCREEN,
     "  return typeof key === 'string' ? key : '';", "  return key == null ? '' : String(key);", "own"),
    ("TR-T75-27 a created key with nothing readable is reported as a failure", SCREEN,
     SET_KEY + "          setStatus('created');",
     "          if (keyFrom(body) === '') { setStatus('failed'); return; }\n" + SET_KEY + "          setStatus('created');", "own"),
    ("TR-T75-28 the unreadable view is a dead end: no way back",
     SCREEN, "          <Text>{t('apiKeys.keyUnreadableMessage')}</Text>\n          <ActionButton onClick={dismiss}>{t('apiKeys.dismissAction')}</ActionButton>\n",
     "          <Text>{t('apiKeys.keyUnreadableMessage')}</Text>\n", "own"),

    # --- AC7 and the instruments ---------------------------------------------------------------------------
    ("TR-T75-29 a new catalogue key is never rendered: the unreadable message is hardcoded away",
     SCREEN, "<Text>{t('apiKeys.keyUnreadableMessage')}</Text>", "<Text>{t('apiKeys.failureMessage')}</Text>", "own"),
    ("TR-T75-30 the fixture secret loses its confusable characters",
     SUITE, "ck_live_ZQXJ0000000000000000lI10.ZQXJlI10Oabcdef", "ck_live_ZQXJ0000000000000000lI10.ZQXJaaaaaabcdef", "own"),
    ("TR-T75-31 the T76 citation names a verification tasks.md does not",
     SUITE, "`apiKeyNotRedisplayedAfterDismiss`/m", "`apiKeyNotRedisplayed`/m", "own"),
]

# ---------------------------------------------------------------------------------------------------------
# EQUIV: ONE HALF OF A DOUBLED RESET. Expected to SURVIVE. If one is KILLED, the claim that the two halves
# are redundant is false and the header above is wrong.
# ---------------------------------------------------------------------------------------------------------
MUTANTS += [
    ("TR-T75-32 EQUIV dismiss does not bump the generation (create still does)",
     SCREEN, "  function dismiss(): void {\n    generation.current += 1;\n", "  function dismiss(): void {\n", "own"),
    ("TR-T75-33 EQUIV dismiss does not clear the key (status 'idle' hides it; T76 owns what remains in state)",
     SCREEN, "  function dismiss(): void {\n    generation.current += 1;\n    setCreatedKey('');\n",
     "  function dismiss(): void {\n    generation.current += 1;\n", "own"),
    ("TR-T75-34 EQUIV create does not reset the acknowledgement (dismiss still does)",
     SCREEN, CREATE_RESETS, CREATE_RESETS.replace("    setAcknowledged(false);\n", ""), "own"),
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
# THE ROWS THE PER-CASE AUDIT DEMANDED. Pass 1: "keeps T74's searches" was killed by nothing, and the
# re-render case only by TR-T75-2, which duplicates the key on EVERY render. Tagged GAP.
# ---------------------------------------------------------------------------------------------------------
MUTANTS += [
    ("TR-T75-35 EQUIV the acknowledgement starts ticked (create's reset hides it) - pass 1's TR-T75-17",
     SCREEN, "const [acknowledged, setAcknowledged] = useState(false);",
     "const [acknowledged, setAcknowledged] = useState(true);", "own"),
    ("TR-T75-36 GAP T74's suite loses its attribute search, which D10 said stays",
     "frontend/src/features/api-keys/apiKeyCreationRejectedWithoutMfaShowsFixedCopy.test.tsx",
     "        expect(everyAttribute(container)).not.toContain(needle);\n", "", "own"),
    ("TR-T75-37 GAP the key appears a second time only after a re-render: the copied line repeats it",
     SCREEN, "<Text>{t('apiKeys.copiedMessage')}</Text>", "<Text>{t('apiKeys.copiedMessage')} {createdKey}</Text>", "own"),
]

# ---------------------------------------------------------------------------------------------------------
# THE ROWS PHASE 10 DEMANDED. Claims no earlier row aimed at alone: dismiss's focus (Phase 7 §4 said so), the
# unparseable-201 arm (TR-T75-26 only feeds a number), and the empty-string key. Tagged PH10.
# ---------------------------------------------------------------------------------------------------------
MUTANTS += [
    ("TR-T75-38 PH10 focus is moved only on 'created', so after dismiss it falls to <body>",
     SCREEN, "if (status === 'idle' || status === 'created') headingRef", "if (status === 'created') headingRef", "own"),
    ("TR-T75-39 PH10 an unparseable 201 rejects the handler, so the screen hangs on 'Creating…'",
     SCREEN, "await response.clone().json().catch(() => undefined) as unknown",
     "await response.clone().json() as unknown", "own"),
    ("TR-T75-40 PH10 an empty-string key is treated as a key: an empty KeyText, copy and box",
     SCREEN, "const showingKey = status === 'created' && createdKey !== '';",
     "const showingKey = status === 'created';", "own"),
]

if __name__ == "__main__":
    sys.exit(main())
