"""T114 mutation harness - R34, L8: the signed receipt at ATTESTED.

SEVENTY-EIGHTH COPY of the machinery (OQ-T32-4). From its `as_tuple` definition to its final return, byte-identical to
T113's and copied to that line only.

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
CAT = "frontend/src/i18n/catalogue.ts"

REVERT_PATHS = ["frontend/src"]

OWN_TESTS = [
    "src/features/invoices/receiptShowsVerifiableFieldsAtAttested.test.tsx",
]
CANARIES = {"TR-T114-1"}
UNFALSIFIABLE = set()

FILES = []
KNOWN_ENVIRONMENTAL_FAILURES = set()
EXPECTED_BASELINE_FAILURES = 0  # of 3717

RS = "frontend/src/features/invoices/ReceiptScreen.tsx"
RR = "frontend/src/features/invoices/ReceiptRoute.tsx"
LINK = "      {state === 'ATTESTED' && receiptUuid !== null ? ("
MUTANTS = [
    ('TR-T114-1 CANARY: no receipt fields', RS, "      {receipt ? (\n        <FieldList>", "      {false ? (\n        <FieldList>", 'own'),
    ('TR-T114-2 any payment carrying a receipt links it', SCREEN, LINK, "      {receiptUuid !== null ? (", 'own'),
    ('TR-T114-3 no payment links its receipt', SCREEN, LINK, "      {state === 'HELD' && receiptUuid !== null ? (", 'own'),
    ('TR-T114-4 two signed fields out of order', RS,
     ("          <FieldListItem label={t('receipt.chainLabel')}>{receipt.chain}</FieldListItem>\n", "          <FieldListItem label={t('receipt.txHashLabel')}>{receipt.txHash}</FieldListItem>\n"),
     ("", "          <FieldListItem label={t('receipt.txHashLabel')}>{receipt.txHash}</FieldListItem>\n          <FieldListItem label={t('receipt.chainLabel')}>{receipt.chain}</FieldListItem>\n"), 'own'),
    ('TR-T114-5 the signing key not shown', RS, "          <FieldListItem label={t('receipt.kmsKeyIdLabel')}>{receipt.kmsKeyId}</FieldListItem>\n", "", 'own'),
    ('TR-T114-6 the amount row unscaled', RS, "{scaleBaseUnits(receipt.amount, receipt.tokenDecimals)}</FieldListItem>", "{receipt.amount}</FieldListItem>", 'own'),
    ('TR-T114-7 the base-unit row scaled', RS, "label={t('receipt.amountBaseUnitsLabel')}>{receipt.amount}</FieldListItem>", "label={t('receipt.amountBaseUnitsLabel')}>{scaleBaseUnits(receipt.amount, receipt.tokenDecimals)}</FieldListItem>", 'own'),
    ('TR-T114-8 the signed time shows the finalized time', RS, "<Timestamp value={receipt.signedAt}", "<Timestamp value={receipt.finalizedAt}", 'own'),
    ('TR-T114-9 a 404 reads as a failure', RS, "        setRead({ kind: 'notFound' });\n        return;", "        setRead({ kind: 'failed' });\n        return;", 'own'),
    ('TR-T114-10 a malformed id is still requested', RS, "  const valid = isInvoiceId(id);", "  const valid = id !== '';", 'own'),
    ('TR-T114-11 a 403 reads as not found', RS, "      if (response.status === 404) {", "      if (response.status === 404 || response.status === 403) {", 'own'),
    ('TR-T114-12 the reader skips the signature', RS, "'fromAddress', 'finalizedAt', 'signature', 'kmsKeyId',", "'fromAddress', 'finalizedAt', 'kmsKeyId',", 'own'),
    ('TR-T114-13 decimals unbounded above', RS, "tokenDecimals < 0 || tokenDecimals > 255) return null;", "tokenDecimals < 0) return null;", 'own'),
    ('TR-T114-14 the amount is not checked for digits', RS, "  if (!DIGITS.test(amount as string)) return null;\n", "", 'own'),
    # TR-T114-15 (an array body accepted) SURVIVED in pass 1 as an EQUIVALENT mutant: an array has none of the
    # fourteen string fields, so the field check refused it anyway. The redundant clause was removed from production.
    ('TR-T114-16 a network failure leaves the screen loading', RS, "      if (current) setRead({ kind: 'failed' });", "      if (current) setRead({ kind: 'loading' });", 'own'),
    ('TR-T114-17 the receipt re-read on a timer', RS, "    return () => {\n      current = false;\n    };", "    const timer = setInterval(() => undefined, 5000);\n    return () => {\n      current = false;\n      clearInterval(timer);\n    };", 'own'),
    ('TR-T114-18 any role sees the receipt', RR, "  return useCanSeeInvoices() ? <ReceiptScreen />", "  return useCanSeeInvoices() || typeof window !== 'undefined' ? <ReceiptScreen />", 'own'),
]

# PASS 2: the twenty cases pass 1 left unreached (07-self-review.md §2).
MUTANTS = MUTANTS[:1] + [
    ('TR-T114-19 a 500 reads as not found', RS, "      if (response.status === 404) {", "      if (response.status === 404 || response.status >= 500) {", 'own'),
    ('TR-T114-20 an array body yields its first element', RS, "  if (typeof data !== 'object' || data === null) return null;\n", "  if (typeof data !== 'object' || data === null) return null;\n  if (Array.isArray(data)) return data[0] as Receipt;\n", 'own'),
    ('TR-T114-21 the reader skips receiptUuid', RS, "  'receiptUuid', 'invoiceUuid', 'paymentUuid', 'merchantAccountUuid', 'chain', 'txHash', 'tokenContractAddress',\n  'amount', 'payToAddress', 'fromAddress', 'finalizedAt', 'signature', 'kmsKeyId', 'signedAt',\n", "  'invoiceUuid', 'paymentUuid', 'merchantAccountUuid', 'chain', 'txHash', 'tokenContractAddress',\n  'amount', 'payToAddress', 'fromAddress', 'finalizedAt', 'signature', 'kmsKeyId', 'signedAt',\n", 'own'),
    ('TR-T114-22 the reader skips invoiceUuid', RS, "  'receiptUuid', 'invoiceUuid', 'paymentUuid', 'merchantAccountUuid', 'chain', 'txHash', 'tokenContractAddress',\n  'amount', 'payToAddress', 'fromAddress', 'finalizedAt', 'signature', 'kmsKeyId', 'signedAt',\n", "  'receiptUuid', 'paymentUuid', 'merchantAccountUuid', 'chain', 'txHash', 'tokenContractAddress',\n  'amount', 'payToAddress', 'fromAddress', 'finalizedAt', 'signature', 'kmsKeyId', 'signedAt',\n", 'own'),
    ('TR-T114-23 the reader skips paymentUuid', RS, "  'receiptUuid', 'invoiceUuid', 'paymentUuid', 'merchantAccountUuid', 'chain', 'txHash', 'tokenContractAddress',\n  'amount', 'payToAddress', 'fromAddress', 'finalizedAt', 'signature', 'kmsKeyId', 'signedAt',\n", "  'receiptUuid', 'invoiceUuid', 'merchantAccountUuid', 'chain', 'txHash', 'tokenContractAddress',\n  'amount', 'payToAddress', 'fromAddress', 'finalizedAt', 'signature', 'kmsKeyId', 'signedAt',\n", 'own'),
    ('TR-T114-24 the reader skips merchantAccountUuid', RS, "  'receiptUuid', 'invoiceUuid', 'paymentUuid', 'merchantAccountUuid', 'chain', 'txHash', 'tokenContractAddress',\n  'amount', 'payToAddress', 'fromAddress', 'finalizedAt', 'signature', 'kmsKeyId', 'signedAt',\n", "  'receiptUuid', 'invoiceUuid', 'paymentUuid', 'chain', 'txHash', 'tokenContractAddress',\n  'amount', 'payToAddress', 'fromAddress', 'finalizedAt', 'signature', 'kmsKeyId', 'signedAt',\n", 'own'),
    ('TR-T114-25 the reader skips chain', RS, "  'receiptUuid', 'invoiceUuid', 'paymentUuid', 'merchantAccountUuid', 'chain', 'txHash', 'tokenContractAddress',\n  'amount', 'payToAddress', 'fromAddress', 'finalizedAt', 'signature', 'kmsKeyId', 'signedAt',\n", "  'receiptUuid', 'invoiceUuid', 'paymentUuid', 'merchantAccountUuid', 'txHash', 'tokenContractAddress',\n  'amount', 'payToAddress', 'fromAddress', 'finalizedAt', 'signature', 'kmsKeyId', 'signedAt',\n", 'own'),
    ('TR-T114-26 the reader skips txHash', RS, "  'receiptUuid', 'invoiceUuid', 'paymentUuid', 'merchantAccountUuid', 'chain', 'txHash', 'tokenContractAddress',\n  'amount', 'payToAddress', 'fromAddress', 'finalizedAt', 'signature', 'kmsKeyId', 'signedAt',\n", "  'receiptUuid', 'invoiceUuid', 'paymentUuid', 'merchantAccountUuid', 'chain', 'tokenContractAddress',\n  'amount', 'payToAddress', 'fromAddress', 'finalizedAt', 'signature', 'kmsKeyId', 'signedAt',\n", 'own'),
    ('TR-T114-27 the reader skips tokenContractAddress', RS, "  'receiptUuid', 'invoiceUuid', 'paymentUuid', 'merchantAccountUuid', 'chain', 'txHash', 'tokenContractAddress',\n  'amount', 'payToAddress', 'fromAddress', 'finalizedAt', 'signature', 'kmsKeyId', 'signedAt',\n", "  'receiptUuid', 'invoiceUuid', 'paymentUuid', 'merchantAccountUuid', 'chain', 'txHash', \n  'amount', 'payToAddress', 'fromAddress', 'finalizedAt', 'signature', 'kmsKeyId', 'signedAt',\n", 'own'),
    ('TR-T114-28 the reader skips payToAddress', RS, "  'receiptUuid', 'invoiceUuid', 'paymentUuid', 'merchantAccountUuid', 'chain', 'txHash', 'tokenContractAddress',\n  'amount', 'payToAddress', 'fromAddress', 'finalizedAt', 'signature', 'kmsKeyId', 'signedAt',\n", "  'receiptUuid', 'invoiceUuid', 'paymentUuid', 'merchantAccountUuid', 'chain', 'txHash', 'tokenContractAddress',\n  'amount', 'fromAddress', 'finalizedAt', 'signature', 'kmsKeyId', 'signedAt',\n", 'own'),
    ('TR-T114-29 the reader skips fromAddress', RS, "  'receiptUuid', 'invoiceUuid', 'paymentUuid', 'merchantAccountUuid', 'chain', 'txHash', 'tokenContractAddress',\n  'amount', 'payToAddress', 'fromAddress', 'finalizedAt', 'signature', 'kmsKeyId', 'signedAt',\n", "  'receiptUuid', 'invoiceUuid', 'paymentUuid', 'merchantAccountUuid', 'chain', 'txHash', 'tokenContractAddress',\n  'amount', 'payToAddress', 'finalizedAt', 'signature', 'kmsKeyId', 'signedAt',\n", 'own'),
    ('TR-T114-30 the reader skips finalizedAt', RS, "  'receiptUuid', 'invoiceUuid', 'paymentUuid', 'merchantAccountUuid', 'chain', 'txHash', 'tokenContractAddress',\n  'amount', 'payToAddress', 'fromAddress', 'finalizedAt', 'signature', 'kmsKeyId', 'signedAt',\n", "  'receiptUuid', 'invoiceUuid', 'paymentUuid', 'merchantAccountUuid', 'chain', 'txHash', 'tokenContractAddress',\n  'amount', 'payToAddress', 'fromAddress', 'signature', 'kmsKeyId', 'signedAt',\n", 'own'),
    ('TR-T114-31 the reader skips kmsKeyId', RS, "  'receiptUuid', 'invoiceUuid', 'paymentUuid', 'merchantAccountUuid', 'chain', 'txHash', 'tokenContractAddress',\n  'amount', 'payToAddress', 'fromAddress', 'finalizedAt', 'signature', 'kmsKeyId', 'signedAt',\n", "  'receiptUuid', 'invoiceUuid', 'paymentUuid', 'merchantAccountUuid', 'chain', 'txHash', 'tokenContractAddress',\n  'amount', 'payToAddress', 'fromAddress', 'finalizedAt', 'signature', 'signedAt',\n", 'own'),
    ('TR-T114-32 the reader skips signedAt', RS, "  'receiptUuid', 'invoiceUuid', 'paymentUuid', 'merchantAccountUuid', 'chain', 'txHash', 'tokenContractAddress',\n  'amount', 'payToAddress', 'fromAddress', 'finalizedAt', 'signature', 'kmsKeyId', 'signedAt',\n", "  'receiptUuid', 'invoiceUuid', 'paymentUuid', 'merchantAccountUuid', 'chain', 'txHash', 'tokenContractAddress',\n  'amount', 'payToAddress', 'fromAddress', 'finalizedAt', 'signature', 'kmsKeyId', \n", 'own'),
    ('TR-T114-33 the amount not checked at all', RS, ("  'receiptUuid', 'invoiceUuid', 'paymentUuid', 'merchantAccountUuid', 'chain', 'txHash', 'tokenContractAddress',\n  'amount', 'payToAddress', 'fromAddress', 'finalizedAt', 'signature', 'kmsKeyId', 'signedAt',\n", "  if (!DIGITS.test(amount as string)) return null;\n"), ("  'receiptUuid', 'invoiceUuid', 'paymentUuid', 'merchantAccountUuid', 'chain', 'txHash', 'tokenContractAddress',\n  'payToAddress', 'fromAddress', 'finalizedAt', 'signature', 'kmsKeyId', 'signedAt',\n", ""), 'own'),
    ('TR-T114-34 the amount type not checked', RS, "  'receiptUuid', 'invoiceUuid', 'paymentUuid', 'merchantAccountUuid', 'chain', 'txHash', 'tokenContractAddress',\n  'amount', 'payToAddress', 'fromAddress', 'finalizedAt', 'signature', 'kmsKeyId', 'signedAt',\n", "  'receiptUuid', 'invoiceUuid', 'paymentUuid', 'merchantAccountUuid', 'chain', 'txHash', 'tokenContractAddress',\n  'payToAddress', 'fromAddress', 'finalizedAt', 'signature', 'kmsKeyId', 'signedAt',\n", 'own'),
    ('TR-T114-35 decimals type and wholeness not checked', RS, "typeof tokenDecimals !== 'number' || !Number.isInteger(tokenDecimals) || ", "", 'own'),
    ('TR-T114-36 decimals wholeness not checked', RS, "!Number.isInteger(tokenDecimals) || ", "", 'own'),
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


if __name__ == "__main__":
    sys.exit(main())
