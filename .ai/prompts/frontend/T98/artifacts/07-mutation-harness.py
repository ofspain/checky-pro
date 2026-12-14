"""T98 mutation harness - R31: a merchant's invoices, their states by name, their amounts scaled from base units.

SIXTY-SECOND COPY of the machinery (OQ-T32-4). From its `as_tuple` definition to its final return, byte-identical to
T97's and copied to that line only.

IT REVERTS WITH `git checkout`. COMMIT YOUR TESTS FIRST. REVERT_PATHS IS `frontend/src` ONLY, so no row touches
`libs/` (the generated payments client is covered by `generatedClientCompiles`' byte-for-byte case instead).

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

SCREEN = "frontend/src/features/invoices/InvoicesScreen.tsx"
ROUTE = "frontend/src/features/invoices/InvoicesRoute.tsx"
AMOUNT = "frontend/src/features/invoices/amount.ts"
ROLES = "frontend/src/auth/roles.ts"
LAYOUT = "frontend/src/app/AuthenticatedLayout.tsx"
CLIENT = "frontend/src/api/client.ts"
CATALOGUE = "frontend/src/i18n/catalogue.ts"

REVERT_PATHS = ["frontend/src"]

OWN_TESTS = [
    "src/features/invoices/invoiceListShowsStatesAndDecimalStringAmounts.test.tsx",
]
CANARIES = {"TR-T98-1"}
UNFALSIFIABLE = set()

FILES = []
KNOWN_ENVIRONMENTAL_FAILURES = set()
EXPECTED_BASELINE_FAILURES = 0  # of 3334

MUTANTS = [
    ('TR-T98-1 CANARY: nobody is offered the invoices',
     ROUTE, '  return useCanSeeInvoices() ? <InvoicesScreen /> :',
     '  return false ? <InvoicesScreen /> :', 'own'),
    ('TR-T98-2 every session is offered the invoices',
     ROUTE, '  return useCanSeeInvoices() ? <InvoicesScreen /> :',
     '  return true ? <InvoicesScreen /> :', 'own'),
    ('TR-T98-3 MERCHANT matched in any case',
     ROLES, "  return roles.includes('MERCHANT');",
     "  return roles.some((role) => role.toUpperCase() === 'MERCHANT');", 'own'),
    ('TR-T98-4 ADMIN offered the invoices too',
     ROLES, "  return roles.includes('MERCHANT');",
     "  return roles.includes('MERCHANT') || roles.includes('ADMIN');", 'own'),
    ('TR-T98-5 no Invoices link',
     LAYOUT, "        {showInvoices ? <TextLink to={`/${INVOICES_PATH}`}>{t('shell.invoices')}</TextLink> : null}\n",
     '', 'own'),
    ('TR-T98-6 the Invoices link for everyone',
     LAYOUT, '        {showInvoices ? <TextLink',
     '        {true ? <TextLink', 'own'),
    ('TR-T98-7 the Invoices link after Admin',
     LAYOUT, "        {showInvoices ? <TextLink to={`/${INVOICES_PATH}`}>{t('shell.invoices')}</TextLink> : null}\n        {showAdmin ? <TextLink to={`/${ADMIN_PATH}`}>{t('shell.admin')}</TextLink> : null}\n",
     "        {showAdmin ? <TextLink to={`/${ADMIN_PATH}`}>{t('shell.admin')}</TextLink> : null}\n        {showInvoices ? <TextLink to={`/${INVOICES_PATH}`}>{t('shell.invoices')}</TextLink> : null}\n", 'own'),
    ('TR-T98-8 the heading takes no focus',
     SCREEN, '    headingRef.current?.focus();\n',
     '', 'own'),
    ('TR-T98-9 payments calls skip the session boundary (no bearer)',
     CLIENT, '  client.use(boundary.middleware(PAYMENTS_PUBLIC_OPERATIONS, PAYMENTS_FINAL_401_OPERATIONS));\n',
     '', 'own'),
    ('TR-T98-10 PREDICTED SURVIVOR: a 401 shows the could-not-load line (EQUIVALENT: the session boundary has already replaced the screen)',
     SCREEN, '        if (!current || response.status === 401) return;',
     '        if (!current) return;', 'survivor'),
    ('TR-T98-11 PREDICTED SURVIVOR: a read landing after unmount is applied (EQUIVALENT: React 19 drops a set on an unmounted component, silently)',
     SCREEN, '        if (!current || response.status === 401) return;',
     '        if (response.status === 401) return;', 'survivor'),
    ('TR-T98-12 a non-200 body is read',
     SCREEN, '        const invoices = response.status === 200 ? readInvoices(data) : null;',
     '        const invoices = readInvoices(data);', 'own'),
    ('TR-T98-13 a transport failure leaves it loading',
     SCREEN, "        if (current) setList({ kind: 'failed' });\n",
     '', 'own'),
    ('TR-T98-14 HELD reads Open',
     SCREEN, "  HELD: 'invoices.stateHeld',",
     "  HELD: 'invoices.stateOpen',", 'own'),
    ('TR-T98-15 UNDERPAID reads Overpaid',
     SCREEN, "  UNDERPAID: 'invoices.stateUnderpaid',",
     "  UNDERPAID: 'invoices.stateOverpaid',", 'own'),
    ('TR-T98-16 any string is a state',
     SCREEN, 'value is InvoiceState => (STATES as readonly unknown[]).includes(value);',
     "value is InvoiceState => typeof value === 'string';", 'own'),
    ('TR-T98-17 a non-array body is iterated',
     SCREEN, '  if (!Array.isArray(data)) return null;',
     '  if (data === null) return null;', 'own'),
    ('TR-T98-18 a non-object item is skipped, not refused',
     SCREEN, "    if (typeof item !== 'object' || item === null) return null;",
     "    if (typeof item !== 'object' || item === null) continue;", 'own'),
    ('TR-T98-19 an item missing a field is skipped, not refused',
     SCREEN, "    if (typeof createdAt !== 'string' || !isState(state)) return null;",
     "    if (typeof createdAt !== 'string' || !isState(state)) continue;", 'own'),
    ('TR-T98-20 invoiceUuid unchecked',
     SCREEN, "typeof invoiceUuid !== 'string' || typeof chain",
     'typeof chain', 'own'),
    ('TR-T98-21 chain unchecked',
     SCREEN, "typeof chain !== 'string' || typeof tokenContractAddress",
     'typeof tokenContractAddress', 'own'),
    ('TR-T98-22 token unchecked',
     SCREEN, " || typeof tokenContractAddress !== 'string') return null;",
     ') return null;', 'own'),
    ('TR-T98-23 createdAt unchecked',
     SCREEN, "    if (typeof createdAt !== 'string' || !isState(state)) return null;",
     '    if (!isState(state)) return null;', 'own'),
    ('TR-T98-24 an amount may hold a point',
     SCREEN, '!/^[0-9]+$/.test(amount)',
     '!/^[0-9.]+$/.test(amount)', 'own'),
    ('TR-T98-25 the amount pattern is unanchored',
     SCREEN, '!/^[0-9]+$/.test(amount)',
     '!/[0-9]+/.test(amount)', 'own'),
    ('TR-T98-26 a numeric amount passes the type check',
     SCREEN, "    if (typeof amount !== 'string' || !/^[0-9]+$/.test(amount)) return null;",
     '    if (!/^[0-9]+$/.test(String(amount))) return null;', 'own'),
    ('TR-T98-27 fractional decimals accepted',
     SCREEN, ' || !Number.isInteger(tokenDecimals) ||',
     ' ||', 'own'),
    ('TR-T98-28 negative decimals accepted',
     SCREEN, ' || tokenDecimals < 0 ||',
     ' ||', 'own'),
    ('TR-T98-29 decimals 256 accepted',
     SCREEN, 'tokenDecimals > 255) return null;',
     'tokenDecimals > 256) return null;', 'own'),
    ('TR-T98-30 decimals 255 refused',
     SCREEN, 'tokenDecimals > 255) return null;',
     'tokenDecimals > 254) return null;', 'own'),
    ('TR-T98-31 any reference accepted',
     SCREEN, "    if (reference !== undefined && reference !== null && typeof reference !== 'string') return null;\n",
     '', 'own'),
    ('TR-T98-32 an absent reference refused',
     SCREEN, "    if (reference !== undefined && reference !== null && typeof reference !== 'string') return null;",
     "    if (reference !== null && typeof reference !== 'string') return null;", 'own'),
    ('TR-T98-33 a blank reference shown as blank',
     SCREEN, "invoice.reference !== null && invoice.reference.trim() !== ''",
     "invoice.reference !== null && invoice.reference !== ''", 'own'),
    ('TR-T98-34 an empty reference shown as empty',
     SCREEN, "invoice.reference !== null && invoice.reference.trim() !== ''",
     'invoice.reference !== null', 'own'),
    ('TR-T98-35 no loading line',
     SCREEN, "        {list.kind === 'loading' ? <Text>{t('invoices.loading')}</Text> : null}\n",
     '', 'own'),
    ('TR-T98-36 no could-not-load line',
     SCREEN, "        {list.kind === 'failed' ? <Text>{t('invoices.failed')}</Text> : null}\n",
     '', 'own'),
    ('TR-T98-37 no empty line',
     SCREEN, "        {list.kind === 'loaded' && list.invoices.length === 0 ? <Text>{t('invoices.empty')}</Text> : null}\n",
     '', 'own'),
    ('TR-T98-38 an empty list renders an empty list',
     SCREEN, "      {list.kind === 'loaded' && list.invoices.length > 0 ? (",
     "      {list.kind === 'loaded' ? (", 'own'),
    ('TR-T98-39 the raw base unit is shown',
     SCREEN, '                {scaleBaseUnits(invoice.amount, invoice.tokenDecimals)}',
     '                {invoice.amount}', 'own'),
    ('TR-T98-40 Token shows the chain',
     SCREEN, "<FieldListItem label={t('invoices.tokenLabel')}>{invoice.tokenContractAddress}</FieldListItem>",
     "<FieldListItem label={t('invoices.tokenLabel')}>{invoice.chain}</FieldListItem>", 'own'),
    ('TR-T98-41 leading zeros kept',
     AMOUNT, "  const digits = amount.replace(/^0+/, '');",
     '  const digits = amount;', 'own'),
    ('TR-T98-42 trailing zeros kept',
     AMOUNT, ".slice(padded.length - decimals).replace(/0+$/, '');",
     '.slice(padded.length - decimals);', 'own'),
    ('TR-T98-43 a point with nothing after it',
     AMOUNT, "  return fraction === '' ? whole : `${whole}.${fraction}`;",
     '  return `${whole}.${fraction}`;', 'own'),
    ('TR-T98-44 padded one digit short',
     AMOUNT, "digits.padStart(decimals + 1, '0')",
     "digits.padStart(decimals, '0')", 'own'),
    ('TR-T98-45 split from the left',
     AMOUNT, '  const whole = padded.slice(0, padded.length - decimals);',
     '  const whole = padded.slice(0, decimals);', 'own'),
    ("TR-T98-46 HELD's word says pending",
     CATALOGUE, "    stateHeld: 'On hold',",
     "    stateHeld: 'Pending',", 'own'),
    ('TR-T98-47 a fixed six-decimal scale',
     SCREEN, 'scaleBaseUnits(invoice.amount, invoice.tokenDecimals)',
     'scaleBaseUnits(invoice.amount, 6)', 'own'),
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


# PASS 2 (per-case audit): the key-leak case was killed by no row.
MUTANTS += [
    ("TR-T98-48 the could-not-load line's key is misspelled (a key name reaches the screen)",
     SCREEN, "? <Text>{t('invoices.failed')}</Text> : null}",
     "? <Text>{t('invoices.failedd')}</Text> : null}", 'own'),
]


if __name__ == "__main__":
    sys.exit(main())
