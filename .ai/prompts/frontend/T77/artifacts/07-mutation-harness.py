"""T77 mutation harness - R25: the key list shows the seven contract fields, and only them.

FORTY-FIRST COPY of the machinery (OQ-T32-4). Machinery below `as_tuple` is byte-identical to T76's.

IT REVERTS WITH `git checkout`. COMMIT YOUR TESTS FIRST. REVERT_PATHS IS `frontend/src` ONLY.

WHAT THIS HARNESS IS AIMED AT: each way the list could show the wrong thing (a field, an order, a null word, a
time) or something extra (keyUuid, a future secret field), each load state, and the two races (fetch while a
key is shown; a stale load overwriting a newer one).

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
STAMP = "frontend/src/app/ui/Timestamp.tsx"
ENTRY = "frontend/src/app/ui/EntryList.tsx"
ITEM = "frontend/src/app/ui/FieldListItem.tsx"

REVERT_PATHS = ["frontend/src"]

OWN_TESTS = [
    "src/features/api-keys/apiKeyListShowsOnlyContractFieldsAndNeverSecrets.test.tsx",
]

CANARIES = {"TR-T77-1"}
UNFALSIFIABLE = set()

FILES = []
KNOWN_ENVIRONMENTAL_FAILURES = set()
EXPECTED_BASELINE_FAILURES = 0  # of 2751

NAME = "              <FieldListItem label={t('apiKeys.nameLabel')}>{key.name}</FieldListItem>\n"
PREFIX = "              <FieldListItem label={t('apiKeys.prefixLabel')}>{key.prefix}</FieldListItem>\n"
SET_KEY = "          setCreatedKey(keyFrom(body));\n"
STALE = "        if (listGeneration.current !== issued) return;\n"
STALE_FAIL = "        if (listGeneration.current === issued) setListStatus('failed');\n"
DISMISS_LOAD = ("    // T77 D4. The new key's metadata is fetched only now, after its plaintext has left the screen.\n"
                "    loadKeys();\n")
MOUNT = "  useEffect(() => {\n    loadKeys();\n  }, []);\n"

MUTANTS = [
    ("TR-T77-1 CANARY: the list never renders, so showList()'s outcome probe fails first",
     SCREEN, "      {keys.length > 0 ? (", "      {false ? (", "own"),

    # --- only the seven (AC4) -------------------------------------------------------------------------
    ("TR-T77-2 keyUuid shown as an eighth field",
     SCREEN, NAME, NAME + "              <FieldListItem label=\"id\">{key.keyUuid}</FieldListItem>\n", "own"),
    ("TR-T77-3 a field beyond the contract leaks into a value (the spread a future refactor might write)",
     SCREEN, "{key.name}</FieldListItem>",
     "{key.name}{String((key as Record<string, unknown>).secretHash ?? '')}</FieldListItem>", "own"),
    ("TR-T77-4 keyUuids leak into an ATTRIBUTE (the list's accessible name), not the text",
     SCREEN, "<EntryList label={t('apiKeys.listLabel')}>",
     "<EntryList label={t('apiKeys.listLabel') + keys.map((k) => k.keyUuid).join('')}>", "own"),

    # --- the seven, right (AC1, AC3) -------------------------------------------------------------------
    ("TR-T77-5 name and prefix swap places (R25's order)",
     SCREEN, NAME + PREFIX, PREFIX + NAME, "own"),
    ("TR-T77-6 the name is trimmed",
     SCREEN, "{key.name}</FieldListItem>", "{key.name.trim()}</FieldListItem>", "own"),
    ("TR-T77-7 the prefix is shortened",
     SCREEN, "{key.prefix}</FieldListItem>", "{key.prefix.slice(0, 12)}</FieldListItem>", "own"),
    ("TR-T77-8 a field's label is the wrong catalogue word",
     SCREEN, "label={t('apiKeys.prefixLabel')}", "label={t('apiKeys.nameLabel')}", "own"),
    ("TR-T77-9 only the first scope is shown",
     SCREEN, "key.scopes.join(', ')", "key.scopes[0]", "own"),
    ("TR-T77-10 scopes joined with a space",
     SCREEN, "key.scopes.join(', ')", "key.scopes.join(' ')", "own"),
    ("TR-T77-11 an empty scope list renders blank",
     SCREEN, "key.scopes.length > 0 ?", "true ?", "own"),

    # --- times and nulls (AC2, AC6) ---------------------------------------------------------------------
    ("TR-T77-12 a null expiry reads as 'never used' (two nulls the same)",
     SCREEN, ": t('apiKeys.doesNotExpire')", ": t('apiKeys.neverUsed')", "own"),
    ("TR-T77-13 revokedAt is never shown: every key reads active",
     SCREEN, "{key.revokedAt ? <Timestamp", "{false ? <Timestamp", "own"),
    ("TR-T77-14 lastUsedAt never shown",
     SCREEN, "{key.lastUsedAt ? <Timestamp", "{false ? <Timestamp", "own"),
    ("TR-T77-15 dateTime normalised to milliseconds, not the server's string",
     STAMP, "dateTime={value}", "dateTime={Number.isNaN(date.getTime()) ? value : date.toISOString()}", "own"),
    ("TR-T77-16 the unparseable guard is gone: Intl throws RangeError in render",
     STAMP, "Number.isNaN(date.getTime())\n", "false\n", "own"),
    ("TR-T77-17 every time shown raw, never formatted",
     STAMP, "Number.isNaN(date.getTime())\n", "true\n", "own"),
    ("TR-T77-18 the visitor's language ignored",
     STAMP, "new Intl.DateTimeFormat(locale,", "new Intl.DateTimeFormat('en-GB',", "own"),

    # --- load states (AC5) ------------------------------------------------------------------------------
    ("TR-T77-19 no load on mount",
     SCREEN, MOUNT, "", "own"),
    ("TR-T77-20 loading not announced",
     SCREEN, "{listStatus === 'loading' ?", "{false ?", "own"),
    ("TR-T77-21 no empty line",
     SCREEN, "{listStatus === 'loaded' && keys.length === 0 ?", "{false ?", "own"),
    ("TR-T77-22 no failure line",
     SCREEN, "{listStatus === 'failed' ?", "{false ?", "own"),
    ("TR-T77-23 a non-array body accepted as a list",
     SCREEN, "if (Array.isArray(data)) {", "if (data) {", "own"),
    ("TR-T77-24 a failed list hides the create form",
     SCREEN, "{status === 'created' ? null : (", "{status === 'created' || listStatus === 'failed' ? null : (", "own"),

    # --- refresh and races (AC7) ------------------------------------------------------------------------
    ("TR-T77-25 dismiss does not refresh",
     SCREEN, DISMISS_LOAD, "", "own"),
    ("TR-T77-26 the list is fetched while the plaintext key is on screen",
     SCREEN, SET_KEY, SET_KEY + "          loadKeys();\n", "own"),
    ("TR-T77-27 no latest-wins guard on success: a slow first load overwrites the refresh",
     SCREEN, STALE, "", "own"),
    ("TR-T77-28 no latest-wins guard on FAILURE: a stale rejection overwrites a loaded list",
     SCREEN, STALE_FAIL, "        setListStatus('failed');\n", "own"),

    # --- primitives ------------------------------------------------------------------------------------
    ("TR-T77-29 EntryList renders no <li>",
     ENTRY, "(child) => <li>{child}</li>", "(child) => child", "own"),
    ("TR-T77-30 FieldListItem labels with a <div>, not a <dt>",
     ITEM, ('<dt className="font-medium text-muted">', '{label}</dt>'),
     ('<div className="font-medium text-muted">', '{label}</div>'), "own"),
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
# PASS 2, FROM THE PER-CASE AUDIT. TR-T77-28 survived (no case had a stale load FAIL); the source scan was
# killed by no row, because every leak row above is visible on screen. These three are invisible on screen.
# ---------------------------------------------------------------------------------------------------------
MUTANTS += [
    ("TR-T77-31 SCAN: the metadata object is spread onto FieldList (which ignores it, so nothing renders)",
     SCREEN, "<FieldList key={key.keyUuid}>", "<FieldList key={key.keyUuid} {...key}>", "own"),
    ("TR-T77-32 SCAN: the metadata object is iterated, harmlessly today",
     SCREEN, "{key.name}</FieldListItem>", "{key.name}{Object.entries(key).length > 99 ? '!' : ''}</FieldListItem>", "own"),
    ("TR-T77-33 SCAN: the screen reads a field R25 does not name, rendering nothing (tsc would refuse; vitest does not typecheck)",
     SCREEN, "{key.name}</FieldListItem>",
     "{key.name}{key.secretHash === '' ? '!' : ''}</FieldListItem>", "own"),
    ("TR-T77-34 EQUIV-BY-DESIGN, A KNOWN LIMIT: the same read through a cast escapes the `key.` scan; nothing renders",
     SCREEN, "{key.name}</FieldListItem>",
     "{key.name}{(key as { secretHash?: string }).secretHash === '' ? '!' : ''}</FieldListItem>", "survivor"),
]

if __name__ == "__main__":
    sys.exit(main())
