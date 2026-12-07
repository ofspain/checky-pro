"""T73 mutation harness - R10, L5: the privileged bootstrap path works and shows no enrollment hint.

THIRTY-SEVENTH COPY of the machinery (OQ-T32-4). Machinery below `as_tuple` is byte-identical to T72's.

IT REVERTS WITH `git checkout`. COMMIT YOUR TESTS FIRST.
REVERT_PATHS IS `frontend/src` ONLY - no contract and no spec mutation.

WHAT THIS HARNESS IS AIMED AT. T73 changes no production file, so its rows are the regressions L5 and R10
forbid on a path that already exists, plus rows against the suite's own instruments:

  - A ROLE OR FACTOR REACHES THE PATH. A role read in the gate, in the route table, a decode in the token
    holder, and a component imported across the cut. Behaviour is unchanged by each (the token is opaque),
    which is exactly why only a source scan can see them.
  - A HINT APPEARS. In a rendered wizard string, in a home string, in an unrendered `mfa.*` value, and a
    role word alone.
  - A BOOTSTRAP UI APPEARS. A bootstrap route, a second MFA route, the wizard made public, a fourth endpoint.
  - THE PATH BREAKS OR LIES. Begin unreachable (canary), the gate skipped, a role sent in the request.
  - THE INSTRUMENTS ROT. Routes skipped or expanded by the graph, a needle weakened, ROLE back to the
    singular-only form Phase 6's own sentinel caught, a bootstrap word dropped, the fixture shortened to
    the shape Phase 3 proposed, T70's judgement edited.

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

SCREEN = "frontend/src/features/mfa/MfaEnrollmentScreen.tsx"
CATALOGUE = "frontend/src/i18n/catalogue.ts"
SUITE = "frontend/src/features/mfa/privilegedBootstrapPathEnrollsWithoutEnrollmentHint.test.tsx"
T70SUITE = "frontend/src/features/mfa/recoveryCodesRequireAcknowledgement.test.tsx"
ROUTES = "frontend/src/app/routes.tsx"
GATE = "frontend/src/auth/RequireSession.tsx"
TOKEN = "frontend/src/auth/accessToken.ts"

REVERT_PATHS = ["frontend/src"]

OWN_TESTS = [
    "src/features/mfa/privilegedBootstrapPathEnrollsWithoutEnrollmentHint.test.tsx",
]

CANARIES = {"TR-T73-1"}
UNFALSIFIABLE = set()

FILES = []
KNOWN_ENVIRONMENTAL_FAILURES = set()
EXPECTED_BASELINE_FAILURES = 0  # of 2675

MUTANTS = [
    # --- CANARY ------------------------------------------------------------------------------------
    ("TR-T73-1 CANARY: begin goes to a path the server does not have, so the wizard never shows a URI. "
     "Every negative over the rendered views would be free if the driver did not assert it reached them",
     SCREEN, "      .POST('/accounts/me/mfa/totp', {})",
     "      .POST('/accounts/me/mfa/totp/nowhere' as '/accounts/me/mfa/totp', {})", "own"),

    # --- A ROLE OR FACTOR REACHES THE PATH (AC2) -----------------------------------------------------
    ("TR-T73-2 the session gate also reads a `roles` claim. Behaviour is unchanged for this opaque token, "
     "which is why AC2 reads source",
     GATE, "  const hasSession = Boolean(accessToken.current());",
     "  const hasSession = Boolean(accessToken.current())\n"
     "    && !(accessToken as unknown as { roles?: string[] }).roles?.includes('NONE');", "own"),
    ("TR-T73-3 the token holder decodes a JWT payload when it sees one. Inert for an opaque token",
     TOKEN, "    return held;",
     "    if (held?.includes('.')) JSON.parse(atob(held.split('.')[1]!));\n    return held;", "own"),
    ("TR-T73-4 the route table attaches the wizard with a role requirement. routes.tsx is SCANNED, so "
     "this must die even though the graph does not expand it",
     ROUTES, "              if (path === MFA_PATH) return { path, element: <MfaEnrollmentScreen /> };",
     "              if (path === MFA_PATH) return { path, element: <MfaEnrollmentScreen />, "
     "handle: { roles: ['USER'] } };", "own"),
    ("TR-T73-5 the wizard imports a non-constant from the route table, so the path now reaches code the "
     "graph does not expand and frozen D1's cut is no longer honest",
     SCREEN, "import { ACCOUNT_PATH } from '../../app/routes';",
     "import { ACCOUNT_PATH, appRoutes } from '../../app/routes';\nvoid appRoutes;", "own"),

    # --- A HINT APPEARS (AC3) ------------------------------------------------------------------------
    ("TR-T73-6 the rendered manual-entry hint says two-factor is required for merchants",
     CATALOGUE, "or enter the setup link below by hand.',",
     "or enter the setup link below by hand. This is required for merchants.',", "own"),
    ("TR-T73-7 home tells the visitor enrollment is required. Rendered on the first view of the path, "
     "outside `mfa.*`",
     CATALOGUE, "    explanation: 'You are signed in. There is nothing here yet.',",
     "    explanation: 'You are signed in. You need to set up two-factor authentication.',", "own"),
    ("TR-T73-8 an `mfa.*` value the walk never renders says `must`. Only the catalogue scan can see it",
     CATALOGUE, "    disableAction: 'Turn off two-factor authentication',",
     "    disableAction: 'You must not turn off two-factor authentication',", "own"),
    ("TR-T73-9 a role word alone, no requirement word: the warning mentions administrators",
     CATALOGUE, "This is the only time they are shown, and each one works once.',",
     "This is the only time they are shown, and each one works once. Administrators keep theirs.',", "own"),

    # --- A BOOTSTRAP UI APPEARS (AC4, AC5) -----------------------------------------------------------
    ("TR-T73-10 a separate bootstrap route is declared, which L5 says does not exist",
     ROUTES, "  'admin',\n", "  'admin',\n  'account/bootstrap',\n", "own"),
    ("TR-T73-11 a second, public MFA route is declared",
     ROUTES, "  SIGNED_OUT_PATH,\n", "  SIGNED_OUT_PATH,\n  'mfa-help',\n", "own"),
    # FIRST RUN: BROKEN, 611 of 2675 ran. `MFA_PATH` is declared at routes.tsx:119, AFTER the public list at
    # :99, so naming it there is a temporal-dead-zone throw at module load. The literal says the same thing.
    ("TR-T73-12 the wizard is made public, so it would run without a bearer",
     ROUTES, "  SIGNED_OUT_PATH,\n", "  SIGNED_OUT_PATH,\n  'account/mfa',\n", "own"),
    ("TR-T73-13 the screen names a fourth MFA endpoint, so T73 would own one on it",
     SCREEN, "  const regenerating = useRef(false);",
     "  const regenerating = useRef(false);\n  void '/accounts/me/mfa/bootstrap';", "own"),
    ("TR-T73-14 T70's judgement of T73 is edited to say T73 owns words on the screen",
     T70SUITE, "It owns no WORDS here", "It owns WORDS here", "own"),

    # --- THE PATH BREAKS OR LIES (AC1) ---------------------------------------------------------------
    ("TR-T73-15 the account link renders before the acknowledgement, so the gate is skipped",
     SCREEN, "              {acknowledged\n                ? <TextLink",
     "              {true\n                ? <TextLink", "own"),
    ("TR-T73-16 confirm also sends the role the visitor is destined for",
     SCREEN, "{ body: { code: trimmed }, parseAs: 'stream' })",
     "{ body: { code: trimmed, role: 'MERCHANT' } as { code: string }, parseAs: 'stream' })", "own"),

    # --- THE INSTRUMENTS ROT -------------------------------------------------------------------------
    ("TR-T73-17 the graph skips routes.tsx instead of scanning it, so a role gate written in the route "
     "table (TR-T73-4) would be invisible",
     SUITE, "    graph.set(file, code);\n    if (file === ROUTES) continue;",
     "    if (file === ROUTES) continue;\n    graph.set(file, code);", "own"),
    ("TR-T73-18 the graph EXPANDS routes.tsx, Phase 3's recursive design. Measured in Phase 4: it reaches "
     "idTokenNonce.ts and its legitimate decode, so AC2 would be refuted by the spec",
     SUITE, "    if (file === ROUTES) continue;\n", "", "own"),
    ("TR-T73-19 the `amr` needle is weakened so it can never match",
     SUITE, "  [/\\bamr\\b/, ", "  [/\\bamrx\\b/, ", "own"),
    ("TR-T73-20 ROLE goes back to the singular-only form Phase 6's sentinel caught",
     SUITE, "const ROLE = /\\b(merchants?|admin(istrator)?s?|privilege[ds]?|roles?)\\b/i;",
     "const ROLE = /\\b(merchant|admin(istrator)?|privileged?|roles?)\\b/i;", "own"),
    ("TR-T73-21 the bootstrap-route expression drops `onboard`",
     SUITE, "first-?login|merchant|onboard/i;", "first-?login|merchant/i;", "own"),
    ("TR-T73-22 the begin fixture is shortened to Phase 3's proposed shape, a 16-character secret the "
     "server never sends",
     SUITE, "?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer", "?secret=JBSWY3DPEHPK3PXP&issuer", "own"),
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
# THE ROWS PHASE 9 DEMANDED. Kimi's Phase 8 §4.2 said the all-caps check would catch a component imported
# from the route table. True for PascalCase; FALSE for an all-caps re-export. Measured before the fix: -23
# passed the Phase 7 suite 16 of 16. §4.3's dynamic-import note is -24. Tagged PH9.
# ---------------------------------------------------------------------------------------------------------
MUTANTS += [
    ("TR-T73-23 PH9 the route table re-exports a non-constant under an all-caps name, and the wizard "
     "imports it. The name passes the convention; the value is code the graph never expands",
     (ROUTES, SCREEN),
     ("export const APP_BASENAME = '/app';", "import { ACCOUNT_PATH } from '../../app/routes';"),
     ("export const APP_BASENAME = '/app';\nexport const ROLE_GATE = createBrowserRouter;",
      "import { ACCOUNT_PATH, ROLE_GATE } from '../../app/routes';\nvoid ROLE_GATE;"), "own"),
    ("TR-T73-24 PH9 home loads a module dynamically, an edge the static extractor cannot follow",
     "frontend/src/app/HomeScreen.tsx", "import { Heading, Screen, Text } from './ui';",
     "import { Heading, Screen, Text } from './ui';\nvoid import('./ui');", "own"),
]

# ---------------------------------------------------------------------------------------------------------
# THE ROW PHASE 10 DEMANDED. The route-import reader is what both cut cases stand on, and they pinned only
# `ACCOUNT_PATH` - the wizard's own import. A reader that saw only `'../../app/routes'` would read one of the
# six files that import from the route table and still pass. Tagged PH10.
# ---------------------------------------------------------------------------------------------------------
MUTANTS += [
    ("TR-T73-25 PH10 the route-import reader matches only the wizard's own specifier, so the five auth/ "
     "files that import from the route table go unread by both cut cases",
     SUITE, "from\\s*'[./]*\\/?app\\/routes'", "from\\s*'\\.\\.\\/\\.\\.\\/app\\/routes'", "own"),
]

if __name__ == "__main__":
    sys.exit(main())
