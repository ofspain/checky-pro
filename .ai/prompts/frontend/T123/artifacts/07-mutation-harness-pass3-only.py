"""T123 mutation harness - R35/R59: a notification arrives in the list, through the fetch stream reader.

EIGHTY-FIFTH COPY of the machinery (OQ-T32-4). From its `as_tuple` definition to its final return, byte-identical to
T122's and copied to that line only.

IT REVERTS WITH `git checkout`. COMMIT YOUR TESTS FIRST. REVERT_PATHS IS `frontend/src` AND `frontend/.oxlintrc.json` ONLY.

EVERY ANCHOR WAS ASSERTED TO MATCH EXACTLY ONCE IN ITS FILE BEFORE THIS FILE WAS WRITTEN.
"""

import os
import re
import signal
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[5]
FRONTEND = REPO / "frontend"

SCREEN = "frontend/src/features/notifications/NotificationsScreen.tsx"
STREAM = "frontend/src/features/notifications/notificationStream.ts"
LINT = "frontend/.oxlintrc.json"
CAT = "frontend/src/i18n/catalogue.ts"

REVERT_PATHS = ["frontend/src", "frontend/.oxlintrc.json"]  # T123: row 26 mutates the lint config

OWN_TESTS = [
    "src/features/notifications/notificationArrivesInList.test.tsx",
]
CANARIES = {"TR-T123-1"}
UNFALSIFIABLE = set()

FILES = []
KNOWN_ENVIRONMENTAL_FAILURES = set()
EXPECTED_BASELINE_FAILURES = 0  # of 3839

ARRIVE = "      setItems((shown) => (listed(shown, arrived.notificationUuid) ? shown : [arrived, ...shown]));\n"
MERGE = "      setItems((shown) => [...shown, ...unread.filter((item) => !listed(shown, item.notificationUuid))]);\n"
BODY = "              {item.body !== item.title ? <Text>{item.body}</Text> : null}\n"
EMPTY = "        {read.kind === 'loaded' && items.length === 0 ? <Text>{t('notifications.empty')}</Text> : null}\n"
FETCH = "    const response = await fetch(NOTIFICATION_STREAM_PATH, {\n"
HEADERS = "      headers: { Authorization: `Bearer ${token}`, Accept: 'text/event-stream' },\n"
SPACE = "    if (value.startsWith(' ')) value = value.slice(1);\n"
ENDS = "        if (c === '\\n' || c === '\\r') {\n"
SKIP = "        if (skipLf) {\n"
DISPATCH = "      if (data.length > 0) onEvent(name === '' ? 'message' : name, data.join('\\n'));\n"
NAMED = "      if (name !== 'notification' || signal.aborted) return;\n"
DECODE = "      parser.push(decoder.decode(value, { stream: true }));\n"
LINK = "  if (link !== undefined && link !== null && typeof link !== 'string') return null;\n"
FIELDS = "const STRINGS = ['notificationUuid', 'category', 'title', 'body', 'createdAt'] as const;"
UNREAD_ITEM = "    if (item === null) return null;\n"
ABORT = "      controller.abort();\n"
OVERRIDE_ES = '          {\n            "name": "EventSource",'
MUTANTS = [
    ('TR-T123-1 CANARY: an arrival is never listed', SCREEN, ARRIVE, "      setItems((shown) => shown);\n", 'own'),
    ('TR-T123-2 an arrival goes to the bottom', SCREEN, ARRIVE, "      setItems((shown) => (listed(shown, arrived.notificationUuid) ? shown : [...shown, arrived]));\n", 'own'),
    ('TR-T123-3 an arrival is listed even when already there', SCREEN, ARRIVE, "      setItems((shown) => [arrived, ...shown]);\n", 'own'),
    ('TR-T123-4 the late unread list repeats an arrival', SCREEN, MERGE, "      setItems((shown) => [...shown, ...unread]);\n", 'own'),
    ('TR-T123-5 the late unread list replaces the arrivals', SCREEN, MERGE, "      setItems(() => unread);\n", 'own'),
    ('TR-T123-6 the body always shown', SCREEN, BODY, "              {true ? <Text>{item.body}</Text> : null}\n", 'own'),
    ('TR-T123-7 the body never shown', SCREEN, BODY, "              {false ? <Text>{item.body}</Text> : null}\n", 'own'),
    ('TR-T123-8 the empty line beside items', SCREEN, EMPTY, "        {read.kind === 'loaded' ? <Text>{t('notifications.empty')}</Text> : null}\n", 'own'),
    ('TR-T123-9 the stream left open on leaving', SCREEN, ABORT, "", 'own'),
    ('TR-T123-10 the token in the URL', STREAM, FETCH, "    const response = await fetch(`${NOTIFICATION_STREAM_PATH}?access_token=${token}`, {\n", 'own'),
    ('TR-T123-11 no Authorization header', STREAM, HEADERS, "      headers: { Accept: 'text/event-stream' },\n", 'own'),
    ('TR-T123-12 no Accept header', STREAM, HEADERS, "      headers: { Authorization: `Bearer ${token}` },\n", 'own'),
    ('TR-T123-13 the space after the colon kept', STREAM, SPACE, "", 'own'),
    ('TR-T123-14 every leading space taken', STREAM, SPACE, "    value = value.trimStart();\n", 'own'),
    ('TR-T123-15 a bare CR is not a line end', STREAM, ENDS, "        if (c === '\\n') {\n", 'own'),
    ('TR-T123-16 the LF of a split CRLF is a second line end', STREAM, SKIP, "        if (false) {\n", 'own'),
    ('TR-T123-17 an event with no data dispatched', STREAM, DISPATCH, "      onEvent(name === '' ? 'message' : name, data.join('\\n'));\n", 'own'),
    ('TR-T123-18 any event name taken', STREAM, NAMED, "      if (signal.aborted) return;\n", 'own'),
    ('TR-T123-19 the decoder not streaming', STREAM, DECODE, "      parser.push(decoder.decode(value));\n", 'own'),
    ('TR-T123-20 any link accepted', STREAM, LINK, "", 'own'),
    ('TR-T123-21 the title not required', STREAM, FIELDS, "const STRINGS = ['notificationUuid', 'category', 'body', 'createdAt'] as const;", 'own'),
    ('TR-T123-22 a bad unread item skipped, not failed', SCREEN, UNREAD_ITEM, "    if (item === null) continue;\n", 'own'),
    ('TR-T123-23 a second file calls fetch', SCREEN, "export function NotificationsScreen() {\n", "export const probe = () => fetch('/x');\nexport function NotificationsScreen() {\n", 'own'),
    ('TR-T123-24 the stream override also lifts EventSource', LINT, (OVERRIDE_ES,), ('          {\n            "name": "EventSourceLifted",',), 'inherited'),
]

# Pass 2 (07 §2): rows for the sixteen cases pass 1 left unreached.
FAILED = "        {read.kind === 'failed' ? <Text>{t('notifications.failed')}</Text> : null}\n"
NOT_ARRAY = "  if (!Array.isArray(body)) return null;\n"
CLIENT_TS = "frontend/src/api/client.ts"
BOUNDARY = "  client.use(boundary.middleware(NOTIFICATIONS_PUBLIC_OPERATIONS, NOTIFICATIONS_FINAL_401_OPERATIONS));\n"
FIELD = "    const field = colon === -1 ? text : text.slice(0, colon);\n"
DATA = "    else if (field === 'data') data.push(value);\n"
KEEP = "      buffer += text.slice(start);\n"
RESET = "      name = '';\n      data = [];\n      return;\n"
PARSE = "      try {\n        parsed = JSON.parse(data);\n      } catch {\n        return;\n      }\n"
VALID = "      if (notification) onNotification(notification);\n"
NO_TOKEN = "  if (token === null) return;\n"
STATUS = "    if (response.status !== 200 || response.body === null) return;\n"
MUTANTS = MUTANTS[:1] + [
    ('TR-T123-25 the empty line never shown', SCREEN, EMPTY, "        {false ? <Text>{t('notifications.empty')}</Text> : null}\n", 'own'),
    ('TR-T123-26 the failure line never shown', SCREEN, FAILED, "        {false ? <Text>{t('notifications.failed')}</Text> : null}\n", 'own'),
    ('TR-T123-27 a non-array read as empty', SCREEN, NOT_ARRAY, "  if (!Array.isArray(body)) return [];\n", 'own'),
    # Replaced after pass 2: the fake boundary threw and killed 20 cases broadly, reaching the bearer case only through
    # its REACHED line. This row keeps the read working and drops only the boundary, so the bearer assertion decides.
    ('TR-T123-28 the list read outside the session boundary', CLIENT_TS, BOUNDARY, "", 'own'),
    ('TR-T123-29 the field keeps its colon', STREAM, FIELD, "    const field = colon === -1 ? text : text.slice(0, colon + 1);\n", 'own'),
    ('TR-T123-30 a comment read as data', STREAM, DATA, "    else if (field === 'data' || field === '') data.push(value);\n", 'own'),
    ('TR-T123-31 a partial line dropped between pieces', STREAM, KEEP, "      buffer = '';\n", 'own'),
    ('TR-T123-32 data not reset after a dispatch', STREAM, RESET, "      name = '';\n      return;\n", 'own'),
    ('TR-T123-33 dispatched on every data line', STREAM, DATA, "    else if (field === 'data') {\n      data.push(value);\n      onEvent(name === '' ? 'message' : name, value);\n    }\n", 'own'),
    ('TR-T123-34 bad JSON ends the stream', STREAM, PARSE, "      parsed = JSON.parse(data);\n", 'own'),
    ('TR-T123-35 an invalid notification passed on', STREAM, VALID, "      onNotification((notification ?? parsed) as InAppNotification);\n", 'own'),
    ('TR-T123-36 opened with no token', STREAM, NO_TOKEN, "", 'own'),
    ('TR-T123-37 a non-200 body read', STREAM, STATUS, "    if (response.body === null) return;\n", 'own'),
]

MUTANTS = MUTANTS[:1] + [m for m in MUTANTS if m[0].startswith('TR-T123-28 ')]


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
