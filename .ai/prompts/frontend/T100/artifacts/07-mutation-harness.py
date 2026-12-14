"""T100 mutation harness - R31: an underpaid invoice shows the exact shortfall, on the invoice detail screen.

SIXTY-FOURTH COPY of the machinery (OQ-T32-4). From its `as_tuple` definition to its final return, byte-identical to
T99's and copied to that line only.

IT REVERTS WITH `git checkout`. COMMIT YOUR TESTS FIRST. REVERT_PATHS IS `frontend/src` ONLY.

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

SCREEN = "frontend/src/features/invoices/InvoiceDetailScreen.tsx"
AMOUNT = "frontend/src/features/invoices/amount.ts"
ROUTE = "frontend/src/features/invoices/InvoiceDetailRoute.tsx"
ROUTES = "frontend/src/app/routes.tsx"

REVERT_PATHS = ["frontend/src"]

OWN_TESTS = [
    "src/features/invoices/underpaymentDiscrepancyShown.test.tsx",
]
CANARIES = {"TR-T100-1"}
UNFALSIFIABLE = set()

FILES = []
KNOWN_ENVIRONMENTAL_FAILURES = set()
EXPECTED_BASELINE_FAILURES = 0  # of 3449

MUTANTS = [
    ('TR-T100-1 CANARY: the shortfall is shown in raw base units',
     SCREEN, '{scaleBaseUnits(shortfall.short, invoice.tokenDecimals)}',
     '{shortfall.short}', 'own'),
    ("TR-T100-2 Paid shows the invoice's amount",
     SCREEN, '{scaleBaseUnits(shortfall.paid, invoice.tokenDecimals)}',
     '{scaleBaseUnits(invoice.amount, invoice.tokenDecimals)}', 'own'),
    ('TR-T100-3 the difference is taken the wrong way round',
     SCREEN, 'baseUnitDifference(invoice.amount, payment.amount)',
     'baseUnitDifference(payment.amount, invoice.amount)', 'own'),
    ('TR-T100-4 the difference is a float',
     AMOUNT, '  const difference = BigInt(larger) - BigInt(smaller);\n  return difference < 0n ? null : difference.toString();',
     '  const difference = Number(larger) - Number(smaller);\n  return difference < 0 ? null : String(difference);', 'own'),
    ('TR-T100-5 more than one payment is read as the first',
     SCREEN, '  if (payments.length !== 1) return null;\n',
     '  if (payments.length === 0) return null;\n', 'own'),
    ('TR-T100-6 any discrepancy, or none, counts as underpaid',
     SCREEN, "  if (payment.amountDiscrepancy !== 'UNDERPAID' || payment.amount === null) return null;",
     '  if (payment.amount === null) return null;', 'own'),
    ('TR-T100-7 a payment in other decimals is compared anyway',
     SCREEN, '  if (payment.tokenDecimals !== invoice.tokenDecimals) return null;\n',
     '', 'own'),
    ('TR-T100-8 a zero shortfall is shown',
     SCREEN, "  if (short === null || short === '0') return null;",
     '  if (short === null) return null;', 'own'),
    ("TR-T100-9 the shortfall is shown whatever the invoice's state",
     SCREEN, "paymentsRead.kind === 'loaded' && invoice.state === 'UNDERPAID'",
     "paymentsRead.kind === 'loaded'", 'own'),
    ('TR-T100-10 an id with surrounding space is accepted (trimmed by isValidUuid)',
     SCREEN, '  const valid = id === id.trim() && isValidUuid(id);',
     '  const valid = isValidUuid(id);', 'own'),
    ('TR-T100-11 no local refusal: every id is sent',
     SCREEN, '  const valid = id === id.trim() && isValidUuid(id);',
     "  const valid = id !== '';", 'own'),
    ('TR-T100-12 a 404 reads as a failure, not as not-found',
     SCREEN, "      if (response.status === 404) {\n        setInvoiceRead({ kind: 'notFound' });\n        return;\n      }\n",
     '', 'own'),
    ('TR-T100-13 a failed payments read fails the whole screen',
     SCREEN, "      if (current) setPaymentsRead({ kind: 'failed' });",
     "      if (current) setInvoiceRead({ kind: 'failed' });", 'own'),
    ('TR-T100-14 a failed payments read is silent',
     SCREEN, "        {invoice && paymentsRead.kind === 'failed' ? <Text>{t('invoice.paymentsFailed')}</Text> : null}\n",
     '', 'own'),
    ('TR-T100-15 the payments line shows beside a failed invoice too',
     SCREEN, "{invoice && paymentsRead.kind === 'failed' ?",
     "{paymentsRead.kind === 'failed' ?", 'own'),
    ('TR-T100-16 any discrepancy word is read',
     SCREEN, "    if (amountDiscrepancy !== null && amountDiscrepancy !== 'UNDERPAID' && amountDiscrepancy !== 'OVERPAID') return null;\n",
     '', 'own'),
    ('TR-T100-17 a payment amount is not checked for digits',
     SCREEN, "    if (amount !== null && (typeof amount !== 'string' || !DIGITS.test(amount))) return null;",
     "    if (amount !== null && typeof amount !== 'string') return null;", 'own'),
    ("TR-T100-18 the invoice's pay-to address is not checked",
     SCREEN, " || typeof payToAddress !== 'string') return null;",
     ' || false) return null;', 'own'),
    ('TR-T100-19 any 2xx invoice body is read',
     SCREEN, '      const invoice = response.status === 200 ? readInvoice(data) : null;',
     '      const invoice = response.ok ? readInvoice(data) : null;', 'own'),
    ('TR-T100-20 Expires shows the creation time',
     SCREEN, '<Timestamp value={invoice.expiresAt} locale={i18n.language} />',
     '<Timestamp value={invoice.createdAt} locale={i18n.language} />', 'own'),
    ('TR-T100-21 the heading is not focused',
     SCREEN, '    headingRef.current?.focus();\n',
     '', 'own'),
    ('TR-T100-22 anyone with a session sees the invoice',
     ROUTE, '  return useCanSeeInvoices() ? <InvoiceDetailScreen />',
     '  return useCanSeeInvoices() || true ? <InvoiceDetailScreen />', 'own'),
    ('TR-T100-23 the difference treats equal as negative',
     AMOUNT, '  return difference < 0n ? null : difference.toString();',
     '  return difference <= 0n ? null : difference.toString();', 'own'),
    ('TR-T100-24 PREDICTED SURVIVOR: a 401 on the payments read is scored a failure (EQUIVALENT: the session boundary has already replaced the screen, so nothing it would set is seen)',
     SCREEN, "    void api.GET('/api/v1/invoices/{invoiceUuid}/payments', params).then(({ data, response }) => {\n      if (!current || response.status === 401) return;",
     "    void api.GET('/api/v1/invoices/{invoiceUuid}/payments', params).then(({ data, response }) => {\n      if (!current) return;", 'survivor'),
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


# PASS 2 (per-case audit): 32 of 89 cases were killed by no row of pass 1, most of them the invoice reader's.
MUTANTS += [
    ('TR-T100-25 the reference is shown as sent, None never',
     SCREEN, "{invoice.reference !== null && invoice.reference.trim() !== '' ? invoice.reference : t('invoices.referenceNone')}",
     '{invoice.reference}', 'own'),
    ('TR-T100-26 the pay-to address is rendered as markup',
     SCREEN, "<FieldListItem label={t('invoice.payToLabel')}>{invoice.payToAddress}</FieldListItem>",
     "<FieldListItem label={t('invoice.payToLabel')}><span dangerouslySetInnerHTML={{ __html: invoice.payToAddress }} /></FieldListItem>", 'own'),
    ('TR-T100-27 no payment count check at all',
     SCREEN, '  if (payments.length !== 1) return null;\n',
     '', 'own'),
    ('TR-T100-28 a payment with no amount yet is compared',
     SCREEN, "  if (payment.amountDiscrepancy !== 'UNDERPAID' || payment.amount === null) return null;",
     "  if (payment.amountDiscrepancy !== 'UNDERPAID') return null;", 'own'),
    ('TR-T100-29 every refusal reads as not-found',
     SCREEN, '      if (response.status === 404) {',
     '      if (response.status >= 400) {', 'own'),
    ('TR-T100-30 a transport failure on the invoice leaves it loading',
     SCREEN, "      if (current) setInvoiceRead({ kind: 'failed' });\n",
     '', 'own'),
    ('TR-T100-31 chain and token are not checked',
     SCREEN, "  if (typeof chain !== 'string' || typeof tokenContractAddress !== 'string' || typeof payToAddress !== 'string') return null;",
     "  if (typeof payToAddress !== 'string') return null;", 'own'),
    ('TR-T100-32 created, expires and state are not checked',
     SCREEN, "  if (typeof createdAt !== 'string' || typeof expiresAt !== 'string' || !isState(state)) return null;\n",
     '', 'own'),
    ('TR-T100-33 the invoice amount and decimals are not checked',
     SCREEN, "  if (typeof amount !== 'string' || !DIGITS.test(amount) || !isDecimals(tokenDecimals)) return null;\n",
     '', 'own'),
    ('TR-T100-34 the reference is not checked',
     SCREEN, "  if (reference !== undefined && reference !== null && typeof reference !== 'string') return null;\n  return {",
     '  return {', 'own'),
    ('TR-T100-35 EQUIVALENT SURVIVOR (Phase 9, from Kimi 08 §6.3): the body need not be an object - a JSON list or string has no named fields, so the field checks refuse it anyway',
     SCREEN, "  if (typeof data !== 'object' || data === null || Array.isArray(data)) return null;",
     '  if (data === null) return null;', 'survivor'),
    ('TR-T100-36 a key name is shown for not-found',
     SCREEN, "<Text>{t('invoice.notFound')}</Text>",
     '<Text>invoice.notFound</Text>', 'own'),
    ('TR-T100-37 the invoice path is built as a template string',
     SCREEN, "api.GET('/api/v1/invoices/{invoiceUuid}', params)",
     "api.GET(`/api/v1/invoices/{invoiceUuid}` as '/api/v1/invoices/{invoiceUuid}', params)", 'own'),
    ('TR-T100-38 the detail route moves',
     ROUTES, "export const INVOICE_DETAIL_PATH = 'invoices/:id';",
     "export const INVOICE_DETAIL_PATH = 'invoice/:id';", 'own'),
    ('TR-T100-39 PREDICTED SURVIVOR: a 401 on the invoice read is scored a failure (EQUIVALENT, as row 24: the boundary has already replaced the screen)',
     SCREEN, "    void api.GET('/api/v1/invoices/{invoiceUuid}', params).then(({ data, response }) => {\n      if (!current || response.status === 401) return;",
     "    void api.GET('/api/v1/invoices/{invoiceUuid}', params).then(({ data, response }) => {\n      if (!current) return;", 'survivor'),
]


# PASS 3: row 35 SURVIVED, unpredicted, and is EQUIVALENT: a JSON list or string has no named fields, so the
# field checks after the guard refuse both anyway. Only the null clause does work alone - this row measures it.
MUTANTS += [
    ("TR-T100-40 no shape guard at all (a null body is destructured)",
     SCREEN, "  if (typeof data !== 'object' || data === null || Array.isArray(data)) return null;\n",
     '', 'own'),
]


if __name__ == "__main__":
    sys.exit(main())
