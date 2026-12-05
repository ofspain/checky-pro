"""T68 mutation harness - R11 clause 3: the recovery codes are shown exactly once.

THIRTY-SECOND COPY of the machinery (OQ-T32-4).

IT REVERTS WITH `git checkout`. COMMIT YOUR TESTS FIRST.
REVERT_PATHS IS `frontend/src` ONLY - no contract and no spec mutation.

WHAT THIS HARNESS IS AIMED AT. "Exactly once" has two halves that pull against each other, and a suite
that only guards one of them looks complete:

  - NOT TWICE is the half everybody instruments. TR-T68-9 and TR-T68-10 are it.
  - NOT ZERO TIMES is the half that costs a visitor their account, and it is the harder one, because every
    instinct about handling a secret - clear it, unmount it, refuse to re-render it - pushes that way.
    TR-T68-1 through TR-T68-8 are it, and TR-T68-4 is the sharpest: it reverts the parse fix, which is
    Phase 4's and Phase 5's OWN frozen decision, and which measurement proved reports a failed enrollment
    after an irreversible success.

FOUR ROWS EXIST BECAUSE SOMETHING WAS FOUND WHILE WRITING THE TABLE, not afterwards:

  - TR-T68-4 (let `openapi-fetch` parse) is the implementation this task froze and planned. The named
    suite caught it in Phase 6 - a 200 carrying `not json at all` rendered the confirm FAILURE line - and
    the row exists so the fix cannot be undone by a later reader who finds the clone ugly.
  - TR-T68-13 (`key={index}`) had nothing to kill until AC12 gained the keying case: nothing in the tree
    cared how a list item was keyed, and an index key makes two renders of different sets share nodes.
  - TR-T68-20 (`font-mono` dropped) had nothing BEHAVIOURAL to kill - the utility table is a source scan,
    so it dies there - which is why AC9's third case asserts the rendered `className`. The reason is not
    cosmetic: base64url contains `l`, `I`, `1`, `O` and `0`.
  - TR-T68-7 (codes NOT reset on failure) had nothing to kill until AC3's failure matrix was built out
    from one status to five, because the stale array only shows after a success followed by a failure.

EVERY ANCHOR WAS READ OUT OF ITS TARGET WITH grep, NOT TYPED (this project's standing lesson), and
`preflight()` asserts a single match for each before any verdict prints. A 0-match prints BROKEN, and
BROKEN IS NOT A SURVIVOR - the run would still end `survivors: none` with the score overstated.

AND THE PER-CASE AUDIT IS BUILT IN FROM THE START, not added in Phase 10. T67 ended Phase 7 at 27/27 with
no survivors while SEVENTEEN of its 43 cases were targeted by no row at all; closing that gap in Phase 10
found three cases that passed for the wrong reason. A kill count answers "did every row die?". It does not
answer "is every case measured?", and only the second question finds a vacuous case.
"""

import os
import re
import signal
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[5]
FRONTEND = REPO / "frontend"

SCREEN = "frontend/src/features/mfa/MfaEnrollmentScreen.tsx"
LIST = "frontend/src/app/ui/RecoveryCodeList.tsx"
CATALOGUE = "frontend/src/i18n/catalogue.ts"
BARREL = "frontend/src/app/ui/index.ts"
SUITE = "frontend/src/features/mfa/recoveryCodesNeverPersistedClientSide.test.tsx"
T66SUITE = "frontend/src/features/mfa/enrollmentBeginShowsProvisioningUriAndQr.test.tsx"
T67SUITE = "frontend/src/features/mfa/enrollmentConfirmRequiresLiveCode.test.tsx"
CENSUS = "frontend/src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts"

REVERT_PATHS = ["frontend/src"]

OWN_TESTS = [
    "src/features/mfa/recoveryCodesNeverPersistedClientSide.test.tsx",
]

CANARIES = {"TR-T69-23"}
UNFALSIFIABLE = set()

FILES = []
KNOWN_ENVIRONMENTAL_FAILURES = set()
EXPECTED_BASELINE_FAILURES = 0  # of 2503

SCAN = SUITE
T22 = "frontend/src/auth/tokensAreNeverWrittenToAnyStorage.test.tsx"

MUTANTS = [
    # --- A LEAK ON EVERY SURFACE THIS SUITE CLAIMS --------------------------------------------------
    ("TR-T69-1 the codes are written to localStorage. The plain violation of R11 clause 5, and the one "
     "every reader expects a suite called `recoveryCodesNeverPersistedClientSide` to catch",
     SCREEN, '        setRecoveryCodes(body?.recoveryCodes ?? []);',
     "        setRecoveryCodes(body?.recoveryCodes ?? []);\n        localStorage.setItem('checky.codes', JSON.stringify(body?.recoveryCodes ?? []));", "own"),

    ("TR-T69-2 the codes are written to sessionStorage under a NEW key. Task 26's stranger sweep should "
     "catch this one too, so the expectation is shared - if T69's own suite misses it, the claim is not "
     "T69's to make",
     SCREEN, '        setRecoveryCodes(body?.recoveryCodes ?? []);',
     "        setRecoveryCodes(body?.recoveryCodes ?? []);\n        sessionStorage.setItem('checky.codes', JSON.stringify(body?.recoveryCodes ?? []));", "own"),

    ("TR-T69-3 THE ROW THIS TASK EXISTS FOR. The codes are packed into the VALUE of a key the carve-out "
     "already permits. Task 26 passes - the key is in its inventory. T22 passes - `auth/returnTarget.ts` "
     "is a sanctioned writer and this is its key. T68 passes - no new key, and its sweep is its own flow. "
     "If AC1 does not kill this, nothing in the repository does",
     SCREEN, '        setRecoveryCodes(body?.recoveryCodes ?? []);',
     "        setRecoveryCodes(body?.recoveryCodes ?? []);\n        sessionStorage.setItem('checky.return-target', `/app/account?c=${(body?.recoveryCodes ?? []).join(',')}`);", "own"),

    ("TR-T69-4 the codes are put into `history.state`. Measured before this task: NOTHING in the tree "
     "asserted on that surface, though it is serialised into the session history entry and readable by "
     "any later script in the origin",
     SCREEN, '        setRecoveryCodes(body?.recoveryCodes ?? []);',
     "        setRecoveryCodes(body?.recoveryCodes ?? []);\n        history.replaceState({ codes: body?.recoveryCodes ?? [] }, '', window.location.href);", "own"),

    ("TR-T69-5 the codes are put into the URL's query string, where they reach the history entry, the "
     "Referer header and any server log on the next navigation",
     SCREEN, '        setRecoveryCodes(body?.recoveryCodes ?? []);',
     "        setRecoveryCodes(body?.recoveryCodes ?? []);\n        history.replaceState(null, '', `${window.location.pathname}?c=${(body?.recoveryCodes ?? []).join(',')}`);", "own"),

    ("TR-T69-6 the codes are written to a cookie, which is sent to the server on every same-origin "
     "request from then on",
     SCREEN, '        setRecoveryCodes(body?.recoveryCodes ?? []);',
     "        setRecoveryCodes(body?.recoveryCodes ?? []);\n        document.cookie = `checky.codes=${(body?.recoveryCodes ?? []).join(',')}`;", "own"),

    ("TR-T69-7 the codes are written to `window.name`, which survives a same-origin navigation and has "
     "no key and no inventory to appear in - so neither task 26 nor T22 could ever have caught it. This "
     "is the surface Kimi's Phase 3 added and the brief had missed",
     SCREEN, '        setRecoveryCodes(body?.recoveryCodes ?? []);',
     "        setRecoveryCodes(body?.recoveryCodes ?? []);\n        window.name = (body?.recoveryCodes ?? []).join(',');", "own"),

    ("TR-T69-8 the codes are written into the document title, which lands in the history entry and the "
     "tab, and is read by screen readers announcing the page",
     SCREEN, '        setRecoveryCodes(body?.recoveryCodes ?? []);',
     "        setRecoveryCodes(body?.recoveryCodes ?? []);\n        document.title = (body?.recoveryCodes ?? []).join(',');", "own"),

    # --- PERSISTENCE WITH NO STORAGE API AT ALL -----------------------------------------------------
    # Run 1 scored this row `inherited`, killed only by a hit-count table and an unrelated scan in
    # `loginChallengeRunsInsideSasFlowAndResumesAtCallback` - accounting kills that measure nothing about
    # persistence. The row's own text claimed AC7 was the only instrument that could see it, and that was
    # FALSE: the first version only WROTE to a module-scope global, and a write nobody reads can never
    # surface in a remount. A module-scope leak is a defect precisely when it is read BACK, so the row now
    # does both, in three coherent edits - which is the only shape AC7 could ever have been about.
    ("TR-T69-9 the codes are cached in MODULE SCOPE and read back on the next mount, so a second visitor "
     "to this screen in the same tab is shown the FIRST visitor's recovery codes. Persistence with no "
     "storage API involved: every sweep in AC1 to AC6 reports clean, because nothing was ever stored. "
     "AC7 CANNOT see it, which two runs proved: the codes render is gated on `status === 'confirmed'` and "
     "status resets on every mount, so a cache read back into `useState` renders nothing on arrival and is "
     "overwritten by the time the second confirm settles. `auth/signOutClearsMemoryAndEndsSasSession.test"
     ".tsx:670` already owns this surface package-wide and is what kills this row - cited, not restated",
     SCREEN,
     ("export function MfaEnrollmentScreen() {",
      "  const [recoveryCodes, setRecoveryCodes] = useState<readonly string[]>([]);",
      "        setRecoveryCodes(body?.recoveryCodes ?? []);"),
     ("let cachedCodes: readonly string[] = [];\n\nexport function MfaEnrollmentScreen() {",
      "  const [recoveryCodes, setRecoveryCodes] = useState<readonly string[]>(cachedCodes);",
      "        setRecoveryCodes(body?.recoveryCodes ?? []);\n        cachedCodes = body?.recoveryCodes ?? [];"),
     "inherited"),

    # --- THE THREE APIs jsdom DOES NOT HAVE: text claims, and they must behave like it ---------------
    ("TR-T69-10 an `indexedDB` call is added. jsdom has no such API, so NO runtime assertion anywhere "
     "could catch this - AC6's source scan is the only thing standing here, which is exactly why it is "
     "labelled as text",
     SCREEN, '        setRecoveryCodes(body?.recoveryCodes ?? []);',
     "        setRecoveryCodes(body?.recoveryCodes ?? []);\n        void indexedDB.open('checky');", "own"),

    ("TR-T69-11 a Cache Storage call is added. `caches` is named in no scan anywhere else in the tree; "
     "task 116 owns the runtime",
     SCREEN, '        setRecoveryCodes(body?.recoveryCodes ?? []);',
     "        setRecoveryCodes(body?.recoveryCodes ?? []);\n        void caches.open('checky');", "own"),

    ("TR-T69-12 a `cookieStore` call is added - the modern cookie API, which `document.cookie` sweeps do "
     "not see and which nothing else in the tree names",
     SCREEN, '        setRecoveryCodes(body?.recoveryCodes ?? []);',
     "        setRecoveryCodes(body?.recoveryCodes ?? []);\n        void cookieStore.set('checky.codes', 'x');", "own"),

    ("TR-T69-13 the codes are written to the clipboard. AC14 is a SNAPSHOT rather than a ban - T70 owns "
     "whether a copy affordance exists - so this row proves the snapshot is live, not that the clipboard "
     "is forbidden",
     SCREEN, '        setRecoveryCodes(body?.recoveryCodes ?? []);',
     "        setRecoveryCodes(body?.recoveryCodes ?? []);\n        void navigator.clipboard.writeText((body?.recoveryCodes ?? []).join(' '));", "own"),

    # --- THE INSTRUMENTS, MUTATED ------------------------------------------------------------------
    ("TR-T69-14 the value sweep goes back to reading KEYS ONLY, which is what every pre-existing sweep "
     "in the tree does. AC1's control is the row that must notice; if the control is the only thing that "
     "dies, that is the control doing its whole job",
     SUITE,
     "  spy.mock.calls.map((call) => `${call[0]}\\u0000${call[1]}`).join('\\u0000');",
     "  spy.mock.calls.map((call) => `${call[0]}`).join('\\u0000');", "own"),

    ("TR-T69-15 the sweep searches for the FIRST fixture only, so a leak of the other nine reports clean. "
     "Two distinct fixture sets (D10) exist to make this visible",
     SUITE, "const codesIn = (haystack: string, codes: readonly string[] = CODES) =>",
     "const codesIn = (haystack: string, codes: readonly string[] = CODES.slice(0, 1)) =>", "own"),

    ("TR-T69-16 the two fixture sets become identical, so AC7's module-scope case cannot tell a surviving "
     "code from a fresh one and passes while measuring nothing",
     SUITE, "const OTHER_CODES = Array.from({ length: 10 }, (_, i) =>",
     "const OTHER_CODES = CODES.length ? CODES : Array.from({ length: 10 }, (_, i) =>", "own"),

    ("TR-T69-17 `stripComments` is dropped from AC9, so the scan matches `MfaEnrollmentScreen.tsx:40` - "
     "T68's own prose documenting the absence - and reports a leak in the file that has none. The "
     "measured tripwire from the freeze",
     SUITE, "        const code = stripComments(await read(path));",
     "        const code = await read(path);", "own"),

    ("TR-T69-18 the flow driver stops asserting the codes RENDERED. Every sweep then searches a screen "
     "that may never have shown a code, and a suite of thirteen blocks passes on an empty page. This is "
     "the vacuity this task is most exposed to, because every claim here is a negative",
     SUITE, "  for (const code of codes) {",
     "  for (const code of codes.slice(0, 0)) {", "own"),

    ("TR-T69-19 AC8's pin goes back to searching the WHOLE of task 26 for `/recovery/i` - the file-scoped "
     "mistake this task committed and fixed. It fails on that suite's honest prose and its own needle, so "
     "the row proves the scoping is load-bearing rather than tidy",
     SUITE, "      const writers = t26.slice(t26.indexOf('const PERMITTED_WRITERS'));",
     "      const writers = t26; void t26.indexOf('const PERMITTED_WRITERS');", "own"),

    ("TR-T69-20 T22's deferral goes back to naming a TASK NUMBER instead of this suite. A sentence erodes "
     "silently - which is the whole reason `FU-T68-2` exists for the MFA suites",
     T22,
     " * recovery codes - which `features/mfa/recoveryCodesNeverPersistedClientSide` (task 69) owns, and which it",
     " * recovery codes (69), and which it", "own"),

    ("TR-T69-21 the header's statement of what this suite CANNOT see is deleted. A page of green then "
     "reads as proof of something the instruments never measured - the bundle, `Set-Cookie`, `httpOnly`, "
     "and three APIs jsdom does not have",
     SUITE, " * - It does not build the bundle.", " * - It builds the bundle.", "own"),

    ("TR-T69-22 the suite's authority silently becomes L3 rather than R11 clause 5. L3 is a TOKEN rule; "
     "`package.md:194` maps this name to R11 alone. A suite enforcing a line nobody wrote is the failure "
     "AC15 exists to prevent",
     SUITE, " * T69 - **R11, clause 5: \"The SPA SHALL NOT store them afterwards.\"**",
     " * T69 - **L3: tokens in memory only.**", "own"),

    # Added after run 3's per-case audit: AC9's control was the one case no row targeted. It is targetable,
    # and this is the shape - somebody tidies the comment away, and AC9's comment-stripping becomes
    # untested. The scan would still pass, so nothing would ever say that its guard had stopped guarding.
    ("TR-T69-24 the comment naming the storage APIs is tidied away. AC9 then passes trivially: there is no "
     "longer any prose for `stripComments` to remove, so the one thing proving that scan looks past "
     "documentation is silently inert, and the next person to add such a comment gets a false leak report",
     SCREEN,
     " * `localStorage`, `sessionStorage`, IndexedDB, a cookie or the clipboard, and the QR is encoded locally",
     " * nothing durable, and the QR is encoded locally", "own"),

    # Added in Phase 9, after Kimi's review left Phase 7's question 3 unanswered and measurement found two
    # production BroadcastChannel modules. jsdom has no BroadcastChannel (undefined), so this can only ever
    # be a text claim - and AC9's extension is the only half of that finding which is R11 clause 5's.
    # Added in Phase 9, after Kimi's review left Phase 7's question 3 unanswered and measurement found two
    # production BroadcastChannel modules. jsdom has no BroadcastChannel (undefined), so this can only ever
    # be a text claim - and AC9's extension is the only half of that finding which is R11 clause 5's.
    #
    # THE FIRST VERSION OF THIS ROW MUTATED ONLY A COMMENT and therefore SURVIVED: a no-op wearing a
    # strong description, because the string replacement that was supposed to build it never matched. The
    # harness caught it the same way it caught three rows of bad codegen earlier in this task.
    ("TR-T69-25 the screen posts the codes to sibling tabs over a `BroadcastChannel`. A keyless surface: "
     "no key for task 26's inventory to reject, no `setItem` for T22's allowlist to catch, and jsdom has "
     "no such API, so NO runtime sweep anywhere could have seen it. AC9's channel scan is the only "
     "instrument standing here",
     SCREEN,
     "        setRecoveryCodes(body?.recoveryCodes ?? []);",
     "        setRecoveryCodes(body?.recoveryCodes ?? []);\n        new BroadcastChannel('checky').postMessage(body?.recoveryCodes ?? []);",
     "own"),

    # --- THE CANARY --------------------------------------------------------------------------------
    ("TR-T69-23 CANARY. The confirm reply carries no codes at all, so the flow reaches the confirmed "
     "screen with nothing on it. Every sweep in this suite then finds nothing and reports clean - so "
     "ONLY the flow driver's rendered-assertion stands between this suite and a page of meaningless "
     "green. A surviving canary means the vacuity guard is inert",
     SCREEN, '        setRecoveryCodes(body?.recoveryCodes ?? []);',
     '        setRecoveryCodes(body?.recoveryCodes ?? []);\n        setRecoveryCodes([]);', "own"),
]

for _required in ("os", "re", "signal", "subprocess", "sys", "Path", "REPO", "FRONTEND", "REVERT_PATHS",
                  "OWN_TESTS", "FILES", "KNOWN_ENVIRONMENTAL_FAILURES", "EXPECTED_BASELINE_FAILURES",
                  "CANARIES", "UNFALSIFIABLE", "MUTANTS", "SCAN",
                  # TASK-SPECIFIC, and the list is per-copy on purpose: keeping last task's vocabulary
                  # would make the check fail on a copy that is CORRECT.
                  "SCREEN", "LIST", "CATALOGUE", "BARREL", "SUITE", "T66SUITE", "T67SUITE",
                  "CENSUS"):
    if _required not in dir():
        raise SystemExit(f"the copy lost `{_required}` - restore it before running anything")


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
