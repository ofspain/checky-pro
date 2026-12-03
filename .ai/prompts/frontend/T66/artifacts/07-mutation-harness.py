"""T66 mutation harness - R11 clause 1: beginning enrollment shows the provisioning URI and a QR of it.
THIRTIETH COPY of the machinery (OQ-T32-4). Twenty rows: nineteen regressions and a canary.

IT REVERTS WITH `git checkout`. COMMIT YOUR TESTS FIRST.
REVERT_PATHS IS `frontend/src` ONLY - no contract and NO SPEC mutation this time. See TR-T66-17.

THIS IS THE FIRST HARNESS IN A WHILE AIMED AT ARITHMETIC RATHER THAN AT COPY. A QR code is the one
artifact in the bundle whose correctness cannot be checked by looking, so most of these rows change a
number by one and produce a symbol that still renders as a perfectly plausible QR:
  - TR-T66-1 is `>=` to `>`, which moves the DEFAULT deployment from version 8 to version 9;
  - TR-T66-2/3/4/20 change one table entry, one generator exponent, the pad order and one block count;
  - TR-T66-5 disables one of the four mask-penalty rules, which changes every module and leaves the
    decoded payload identical - so only hand-computed arithmetic can see it;
  - TR-T66-7 renders the TRANSPOSE, which is the mutant that looks most convincingly like a working code.

TR-T66-18 IS THE ROW THAT DEFENDS THE ORACLE ITSELF. It reverts `readMask` to the bug it actually had -
reading the five format data bits from positions 4-0 instead of 14-10. On a mask-0 grid both readings
return 0, so the published-value case is only non-vacuous because of its mask-5 half; this row is what
proves that half is load-bearing rather than decorative.

TWO ROWS HAD NOTHING TO KILL WHEN THE PLAN WAS WRITTEN, and the fix was to the suite, not the row:
  - TR-T66-4 (pad bytes swapped) - the reader stops after `length` bytes, so no round trip ever looks at
    a pad codeword. AC3 gained a case that decodes the codewords of a one-byte payload and compares all
    sixteen to hand-derived values.
  - TR-T66-19 (the recorder reports a constant bearer) - asserting the header equals `Bearer <TOKEN>` is
    satisfied just as well by a transport that invents the string. AC6 gained a control that retains a
    DIFFERENT token and requires the recorded value to follow it.
Finding these before the run, rather than as two survivors after it, is the only reason the coverage
number below means anything.

EVERY ANCHOR WAS READ OUT OF ITS TARGET, NOT TYPED, and the preflight asserts a single match for each,
re-run after any later edit to a mutated file (T59's Phase 10 lesson: TR-T59-8 anchored on the exact line
Phase 9 had edited, and a 0-match prints BROKEN, which is not a survivor).
"""

import os
import re
import signal
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[5]
FRONTEND = REPO / "frontend"

ENCODER = "frontend/src/features/mfa/qr/encodeQr.ts"
SYMBOL = "frontend/src/app/ui/QrSymbol.tsx"
SCREEN = "frontend/src/features/mfa/MfaEnrollmentScreen.tsx"
ROUTES = "frontend/src/app/routes.tsx"
SUITE = "frontend/src/features/mfa/enrollmentBeginShowsProvisioningUriAndQr.test.tsx"
T59SUITE = "frontend/src/features/account/identityErrorsIdenticalAcrossTokenStates.test.tsx"

REVERT_PATHS = ["frontend/src"]

OWN_TESTS = [
    "src/features/mfa/enrollmentBeginShowsProvisioningUriAndQr.test.tsx",
]

CANARIES = {"TR-T66-21"}
UNFALSIFIABLE = set()

FILES = []
KNOWN_ENVIRONMENTAL_FAILURES = set()
EXPECTED_BASELINE_FAILURES = 0  # of 2380

SCAN = SUITE

MUTANTS = [
    ("TR-T66-1 the capacity comparison becomes `>`, which moves the DEFAULT 152-byte deployment to "
     "version 9 - a larger, different, still perfectly scannable symbol, which is why no visual check "
     "could ever catch this and only the 152/153 boundary can",
     ENCODER, "    if (byteCapacity(version) >= byteLength) return version;",
     "    if (byteCapacity(version) > byteLength) return version;", "own"),

    ("TR-T66-2 version 3's error-correction codeword count is off by one - the hand-entered column the "
     "whole derivation rests on, and 26 divides into 1 block so nothing else complains",
     ENCODER, "  10, 16, 26, 36, 48, 64, 72, 88, 110, 130, 150, 176, 198, 216, 240, 280, 308, 338, 364, 416,",
     "  10, 16, 27, 36, 48, 64, 72, 88, 110, 130, 150, 176, 198, 216, 240, 280, 308, 338, 364, 416,", "own"),

    ("TR-T66-3 the Reed-Solomon generator polynomial uses the wrong root - must kill the published "
     "worked-example vector, the one component whose silent failure is most expensive",
     ENCODER, "      next[j + 1] ^= gfMul(poly[j], GF_EXP[i]);",
     "      next[j + 1] ^= gfMul(poly[j], GF_EXP[i + 1]);", "own"),

    ("TR-T66-4 the two pad codewords are swapped - invisible to every round trip, because the reader "
     "stops after `length` bytes; only AC3's hand-derived codeword case sees it",
     ENCODER, "const PAD_CODEWORDS = [0xec, 0x11] as const;",
     "const PAD_CODEWORDS = [0x11, 0xec] as const;", "own"),

    ("TR-T66-5 the finder-like-pattern penalty (N3) stops scoring - changes which mask is chosen, "
     "therefore every module, and leaves the decoded payload identical: unmeasurable by any round trip",
     ENCODER, "      if (matches((k) => modules[i][j + k])) penalty += 40;",
     "      if (matches((k) => modules[i][j + k])) penalty += 0;", "own"),

    ("TR-T66-6 the quiet zone is not drawn - the symbol is correct and a scanner may still never find it",
     SYMBOL,
     ("    const span = modules.length + QUIET_ZONE_MODULES * 2;",
      "        ? `M${c + QUIET_ZONE_MODULES} ${r + QUIET_ZONE_MODULES}h1v1h-1z`"),
     ("    const span = modules.length;",
      "        ? `M${c} ${r}h1v1h-1z`"), "own"),

    ("TR-T66-7 the SVG draws the TRANSPOSE of the matrix - the mutant that looks most like a working QR, "
     "and the reason AC2 decodes the rendered output rather than trusting the encoder",
     SYMBOL, "        ? `M${c + QUIET_ZONE_MODULES} ${r + QUIET_ZONE_MODULES}h1v1h-1z`",
     "        ? `M${r + QUIET_ZONE_MODULES} ${c + QUIET_ZONE_MODULES}h1v1h-1z`", "own"),

    ("TR-T66-8 the URI text node is emptied, QR kept - must kill AC1 and AC5, because a QR alone is "
     "unusable to a screen reader and to anyone whose phone is the device showing the page",
     SCREEN, "          <Text>{provisioningUri}</Text>",
     "          <Text>{''}</Text>", "own"),

    ("TR-T66-9 the symbol's accessible name is emptied - must kill AC5",
     SYMBOL, "        aria-label={label}",
     '        aria-label=""', "own"),

    ("TR-T66-10 the screen caches the URI in sessionStorage 'for convenience' - must kill AC7 both ways, "
     "by the spy and by the source scan",
     SCREEN, "        setProvisioningUri(uri);",
     "        globalThis.sessionStorage.setItem('mfa.uri', uri);\n        setProvisioningUri(uri);", "own"),

    ("TR-T66-11 an off-origin image is rendered with the secret in its query string - the exact leak L9 "
     "forbids, and the one a hosted QR service would have been",
     SCREEN, "          <Text>{t('mfa.manualEntryHint')}</Text>",
     "          <img src={`https://qr.example.net/i?d=${provisioningUri}`} alt=\"\" />\n"
     "          <Text>{t('mfa.manualEntryHint')}</Text>", "own"),

    ("TR-T66-12 failure is decided by the status number instead of response.ok - must kill AC10's "
     "POSITIVE assertion, the one that stops a deleted branch satisfying every forbidden-read check",
     SCREEN, "        const uri = response.ok ? (data?.provisioningUri ?? '') : '';",
     "        const uri = response.status === 201 ? (data?.provisioningUri ?? '') : '';", "own"),

    ("TR-T66-13 the route keeps its path but loses its element, so 'account/mfa' goes back to being "
     "inert - which is the central route-level deliverable of this task",
     ROUTES, "              if (path === MFA_PATH) return { path, element: <MfaEnrollmentScreen /> };",
     "              if (path === MFA_PATH) return { path };", "own"),

    ("TR-T66-14 a literal replaces the catalogue call for the heading - must kill AC9 from both sides, "
     "the key-set comparison and the literal scan",
     SCREEN, "      <Heading ref={headingRef}>{t('mfa.heading')}</Heading>",
     "      <Heading ref={headingRef}>Set up an authenticator app</Heading>", "own"),

    ("TR-T66-16 T59's cited response.ok scan is RENAMED - must kill AC10's citation case. A citation is "
     "only worth more than a behavioural duplicate if its breaking is DETECTED (T59's TR-T59-20)",
     T59SUITE, "'%s consults response.ok and nothing else'",
     "'%s consults response.ok only'", "own"),

    ("TR-T66-17 a cited exclusion is renamed IN THIS SUITE's table rather than in spec/frontend/tasks.md "
     "- must kill AC11. The spec is never mutated: REVERT_PATHS covers `frontend/src` only, so a spec "
     "mutant would not be reverted at all, and 'never modify the specification files' exists for exactly "
     "the case where a harness dies mid-row. Renaming the citing side proves the same link",
     SUITE, "      [67, 'enrollmentConfirmRequiresLiveCode'],",
     "      [67, 'enrollmentConfirmNeedsLiveCode'],", "own"),

    ("TR-T66-18 the ORACLE's format reader goes back to the bug it actually had, taking the five data "
     "bits from positions 4-0 - on a mask-0 grid both readings return 0, so this is what proves the "
     "published-value case's mask-5 half is load-bearing and not decoration",
     SUITE, "const readMask = (modules: readonly boolean[][]) => ((readFormat(modules) ^ FORMAT_XOR) >> 10) & 0b111;",
     "const readMask = (modules: readonly boolean[][]) => ((readFormat(modules) ^ FORMAT_XOR) >> 0) & 0b111;", "own"),

    ("TR-T66-19 the transport reports a CONSTANT bearer instead of the request's - the vacuity AC6's "
     "control was added for, in the shape T58 and T59 both met: a recorded field that no longer comes "
     "off the thing it claims to describe",
     SUITE, "      authorization: request.headers.get('Authorization'),",
     "      authorization: `Bearer ${TOKEN}`,", "own"),

    ("TR-T66-20 version 8 is interleaved over 2 blocks instead of 4 - 88 EC codewords still divide "
     "evenly, so the encoder raises nothing; only the oracle's INDEPENDENT de-interleaving disagrees",
     ENCODER, "  1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16,",
     "  1, 1, 1, 2, 2, 4, 4, 2, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16,", "own"),

    # --- ROWS 22-30: ADDED AFTER THE FIRST RUN SCORED 19/19 WITH NINE CASES UNMEASURED ------------
    # 19/19 killed and 33 of 42 cases covered are not the same statement, and the first number reads as
    # the second unless the per-case audit is actually run. Every row below exists because a case held no
    # targeted kill - the gap T58 found twice behind a clean score.

    ("TR-T66-22 version EIGHT's error-correction count is off by four - TR-T66-2 moves version 3, which "
     "leaves the 152 landmark itself unmeasured; 92 still divides into 4 blocks, so nothing else objects",
     ENCODER, "  10, 16, 26, 36, 48, 64, 72, 88, 110, 130, 150, 176, 198, 216, 240, 280, 308, 338, 364, 416,",
     "  10, 16, 26, 36, 48, 64, 72, 92, 110, 130, 150, 176, 198, 216, 240, 280, 308, 338, 364, 416,", "own"),

    ("TR-T66-23 the MIRRORED URI loses a secret character, so it no longer matches what the backend "
     "builds - must kill the length measurement, which is the premise the whole 152/153 boundary rests on",
     SUITE, "  + `?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer=${encodeURIComponent(issuer)}`",
     "  + `?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PX&issuer=${encodeURIComponent(issuer)}`", "own"),

    ("TR-T66-24 an over-long payload CLAMPS to version 20 instead of throwing - the quiet failure, where "
     "the symbol encodes a truncated secret and still scans",
     ENCODER,
     "  throw new Error(\n"
     "    `QR: ${byteLength} bytes exceeds version ${MAX_VERSION} at level M (${byteCapacity(MAX_VERSION)})`,\n"
     "  );",
     "  return MAX_VERSION;", "own"),

    ("TR-T66-25 alignment patterns are spaced on a 8-version interval instead of 7 - must kill the "
     "published centre-coordinate table",
     ENCODER, "  const intervals = Math.floor(version / 7) + 1;",
     "  const intervals = Math.floor(version / 8) + 1;", "own"),

    ("TR-T66-26 the ORACLE stops refusing a non-byte-mode header - must kill the corruption case, which "
     "is what shows the round trip reads the modules rather than anything cached beside them",
     SUITE, "  if (mode !== 0b0100) throw new Error(`decode: mode ${mode.toString(2)} is not byte mode`);",
     "  void mode;", "own"),

    ("TR-T66-27 the test's `transpose` helper stops transposing - without this row the transpose case "
     "could pass on a helper that returned its input, proving nothing about TR-T66-7's killer",
     SUITE, "const transpose = (m: readonly boolean[][]) => m.map((_, r) => m.map((row) => row[r]));",
     "const transpose = (m: readonly boolean[][]) => m.map((row) => [...row]);", "own"),

    ("TR-T66-28 the contract path is assembled as a template literal while the request stays identical - "
     "must kill AC6's SOURCE case and nothing else, which is what makes that case more than a duplicate "
     "of the behavioural one",
     SCREEN, "      .POST('/accounts/me/mfa/totp', {})",
     "      .POST(`/accounts/me/mfa/totp` as '/accounts/me/mfa/totp', {})", "own"),

    ("TR-T66-29 the screen declares a recovery-codes holder, which is T68/T69's to own - must kill "
     "AC11's negative scan without touching anything else",
     SCREEN, "  const [provisioningUri, setProvisioningUri] = useState('');",
     "  const [provisioningUri, setProvisioningUri] = useState('');\n"
     "  const recoveryCodes: string[] = [];\n  void recoveryCodes;", "own"),

    # THE FIRST VERSION OF THIS ROW DID NOT DO WHAT IT SAID. It added a top-level `account/mfa` route
    # while LEAVING the path in `AUTHENTICATED_ROUTE_PATHS`, so the gated route still matched first and
    # the outer one was shadowed: the redirect case passed and six unrelated cases failed instead. The
    # row was KILLED, by its own suite, with the criterion it was written for still unmeasured - which is
    # exactly the misattribution a per-case audit exists to catch and a kill count cannot. The path has
    # to LEAVE the authenticated list for the mutant to mean what its label claims.
    ("TR-T66-30 the new route leaves the authenticated list and is attached as a PUBLIC one - the "
     "plausible mistake for this task and the one TR-T66-13 cannot see: the screen is reachable, renders "
     "correctly, and no longer needs a session to mint a TOTP secret",
     # AND THE SECOND VERSION WAS BROKEN, for the reason T57's TR118 recorded: DELETING the entry removed
     # two `it.each` rows elsewhere, the total dropped, and the guard reported BROKEN - correctly, because
     # a row that stops tests from existing measures nothing. So the entry is RENAMED rather than removed:
     # the authenticated list keeps its length, and `account/mfa` becomes a public route for real.
     ROUTES,
     ("  MFA_PATH,\n",
      "      { path: '*', element: <RedirectToSignIn /> },"),
     ("  'account/mfa-gated',\n",
      "      { path: MFA_PATH, element: <MfaEnrollmentScreen /> },\n"
      "      { path: '*', element: <RedirectToSignIn /> },"), "own"),

    # --- ROWS 31-32: ADDED IN PHASE 9, for the two gaps my own post-review pass found ------------
    ("TR-T66-31 the mask is never chosen - the first candidate wins and the other seven are scored and "
     "discarded. Every other claim in the suite survives this: the penalty figures still hold, the "
     "recorded mask still matches the declared one, and every round trip still decodes",
     ENCODER, "    if (penalty < bestPenalty) {",
     "    if (bestPenalty === Number.POSITIVE_INFINITY) {", "own"),

    ("TR-T66-32 the generator polynomial is correct up to degree 10 and wrong above it - so version 1's "
     "PUBLISHED vector still passes and every other version's error correction is broken. The row that "
     "shows the syndrome case is reaching where the published example cannot",
     ENCODER, "  for (let i = 0; i < degree; i += 1) {",
     "  for (let i = 0; i < Math.min(degree, 10); i += 1) {", "own"),

    ("TR-T66-21 CANARY the server answers with a different URI than the one the case asserts - every "
     "behavioural claim about 'the URI the server sent' should notice",
     SUITE, "    return new Response(status === 201 ? JSON.stringify({ provisioningUri: uri }) : null, {",
     "    return new Response(status === 201\n"
     "      ? JSON.stringify({ provisioningUri: 'otpauth://totp/Other:0?secret=AAAA&issuer=Other' })\n"
     "      : null, {", "own"),
]


# --- COPY SELF-CHECK -------------------------------------------------------------------------------
# The names the machinery needs are asserted HERE, before a single mutant is applied, rather than being
# discovered by a NameError after the baseline has been run. Copy 20 lost two names and found out forty
# minutes into a run; T48 lost `FRONTEND`, T49 lost `os`/`re`/`signal`.
for _required in ("os", "re", "signal", "subprocess", "sys", "Path", "REPO", "FRONTEND", "REVERT_PATHS",
                  "OWN_TESTS", "FILES", "KNOWN_ENVIRONMENTAL_FAILURES", "EXPECTED_BASELINE_FAILURES",
                  "CANARIES", "UNFALSIFIABLE", "MUTANTS", "SCAN",
                  # TASK-SPECIFIC, and the list is per-copy on purpose: keeping last task's vocabulary
                  # would make the check fail on a copy that is CORRECT.
                  "ENCODER", "SYMBOL", "SCREEN", "ROUTES", "SUITE", "T59SUITE"):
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
