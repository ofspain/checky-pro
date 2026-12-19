"""T104 mutation harness - R31, L6: a merchant creates an invoice through the generated client.

SIXTY-EIGHTH COPY of the machinery (OQ-T32-4). From its `as_tuple` definition to its final return, byte-identical to
T103's and copied to that line only.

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

FORM = "frontend/src/features/invoices/InvoiceCreateForm.tsx"
LIST = "frontend/src/features/invoices/InvoicesScreen.tsx"
AMT = "frontend/src/features/invoices/amount.ts"
OPT = "frontend/src/app/ui/ChoiceOption.tsx"
GRP = "frontend/src/app/ui/ChoiceGroup.tsx"
CAT = "frontend/src/i18n/catalogue.ts"

REVERT_PATHS = ["frontend/src"]

OWN_TESTS = [
    "src/features/invoices/invoiceCreateSubmitsThroughGeneratedClient.test.tsx",
]
CANARIES = {"TR-T104-1"}
UNFALSIFIABLE = set()

FILES = []
KNOWN_ENVIRONMENTAL_FAILURES = set()
EXPECTED_BASELINE_FAILURES = 0  # of 3585

MUTANTS = [
    ('TR-T104-1 CANARY: no submission ever sends',
     FORM, '    if (inFlight.current) return;\n',
     '    if (true) return;\n', 'own'),
    ('TR-T104-2 no in-flight guard: a second submit sends again',
     FORM, '    if (inFlight.current) return;\n',
     '', 'own'),
    ('TR-T104-3 an answer never frees the form',
     FORM, '        inFlight.current = false;\n        if (response.status === 401) return;\n',
     '        if (response.status === 401) return;\n', 'own'),
    ('TR-T104-4 a network failure never frees the form',
     FORM, '      }, () => {\n        inFlight.current = false;\n',
     '      }, () => {\n', 'own'),
    ('TR-T104-5 decimals 256 accepted',
     FORM, '  return decimals <= 255 ? decimals : null;',
     '  return decimals <= 256 ? decimals : null;', 'own'),
    ('TR-T104-6 decimals with a leading zero accepted',
     FORM, '  if (!/^(0|[1-9][0-9]{0,2})$/.test(text)) return null;',
     '  if (!/^[0-9]{1,3}$/.test(text)) return null;', 'own'),
    ('TR-T104-7 decimals sent as the typed text',
     FORM, '      tokenDecimals: decimals,\n',
     '      tokenDecimals: decimalsText,\n', 'own'),
    ('TR-T104-8 the amount sent as typed, not in base units',
     FORM, '      amount: baseUnits,\n',
     '      amount: amountText,\n', 'own'),
    ('TR-T104-9 the token sent untrimmed',
     FORM, '      tokenContractAddress: token.trim(),\n',
     '      tokenContractAddress: token,\n', 'own'),
    ('TR-T104-10 the pay-to sent untrimmed',
     FORM, '      payToAddress: payTo.trim(),\n',
     '      payToAddress: payTo,\n', 'own'),
    ('TR-T104-11 a blank reference sent as an empty string',
     FORM, "      ...(trimmedReference === '' ? {} : { reference: trimmedReference }),\n",
     '      reference: trimmedReference,\n', 'own'),
    ('TR-T104-12 the reference never trimmed (length and body)',
     FORM, '    const trimmedReference = reference.trim();\n',
     '    const trimmedReference = reference;\n', 'own'),
    ('TR-T104-13 a 141-character reference accepted',
     FORM, "    if (trimmedReference.length > 140) local.push('reference');",
     "    if (trimmedReference.length > 141) local.push('reference');", 'own'),
    ('TR-T104-14 a local refusal marks only the first field',
     FORM, '      announce(null);\n      refuse(local);\n',
     '      announce(null);\n      refuse(local.slice(0, 1));\n', 'own'),
    ('TR-T104-15 a refusal moves no focus',
     FORM, '    if (first) refs[first].current?.focus();\n',
     '', 'own'),
    ('TR-T104-16 a refusal focuses the LAST marked field',
     FORM, '    const first = FIELDS.find((field) => fields.includes(field));',
     '    const first = [...FIELDS].reverse().find((field) => fields.includes(field));', 'own'),
    ('TR-T104-17 a local refusal announces not-created',
     FORM, '      announce(null);\n      refuse(local);\n',
     "      announce('notCreated');\n      refuse(local);\n", 'own'),
    ('TR-T104-18 a 400 marks nothing',
     FORM, '        if (response.status === 400) refuse(violatedFields(error));\n',
     '', 'own'),
    ('TR-T104-19 tokenDecimals maps to the amount field',
     FORM, "  tokenDecimals: 'decimals',\n",
     "  tokenDecimals: 'amount',\n", 'own'),
    ('TR-T104-20 no own-property check on the violation field (equivalent: an inherited value names no field the form marks)',
     FORM, "typeof field === 'string' && Object.hasOwn(VIOLATION_FIELDS, field) ? VIOLATION_FIELDS[field] : undefined",
     "typeof field === 'string' ? VIOLATION_FIELDS[field] : undefined", 'survivor'),
    ('TR-T104-21 a 201 always lands on the list',
     FORM, "            navigate(`/${INVOICE_DETAIL_PATH.replace(':id', id)}`);\n",
     "            navigate('/invoices');\n", 'own'),
    ('TR-T104-22 any string id is navigated to, unchecked',
     FORM, "  return typeof invoiceUuid === 'string' && isInvoiceId(invoiceUuid) ? invoiceUuid : null;",
     "  return typeof invoiceUuid === 'string' ? invoiceUuid : null;", 'own'),
    ('TR-T104-23 an unusable 201 does not re-read the list',
     FORM, '          onCreated();\n',
     '', 'own'),
    ('TR-T104-24 a 401 also announces not-created (equivalent: the boundary has already replaced the screen)',
     FORM, '        if (response.status === 401) return;\n',
     '', 'survivor'),
    ('TR-T104-25 the submit is never busy',
     FORM, '<SubmitButton aria-busy={creating ? true : undefined}>',
     '<SubmitButton aria-busy={undefined}>', 'own'),
    ('TR-T104-26 the creating line is never announced',
     LIST, "        {createStatus === 'creating' ? <Text>{t('invoiceCreate.creating')}</Text> : null}\n",
     '', 'own'),
    ('TR-T104-27 the not-created line is never announced',
     LIST, "        {createStatus === 'notCreated' ? <Text>{t('invoiceCreate.notCreated')}</Text> : null}\n",
     '', 'own'),
    ('TR-T104-28 not-created only for a 400',
     FORM, "        announce('notCreated');\n        if (response.status === 400)",
     "        announce(response.status === 400 ? 'notCreated' : null);\n        if (response.status === 400)", 'own'),
    ('TR-T104-29 a network failure announces nothing',
     FORM, "        inFlight.current = false;\n        announce('notCreated');\n      });",
     '        inFlight.current = false;\n        announce(null);\n      });', 'own'),
    ('TR-T104-30 any 2xx counts as created',
     FORM, '        if (response.status === 201) {',
     '        if (response.ok) {', 'own'),
    ('TR-T104-31 the form is hidden when the list fails',
     LIST, '      <InvoiceCreateForm onStatus={setCreateStatus} onCreated={() => setReads((n) => n + 1)} />\n',
     "      {list.kind !== 'failed' ? <InvoiceCreateForm onStatus={setCreateStatus} onCreated={() => setReads((n) => n + 1)} /> : null}\n", 'own'),
    ('TR-T104-32 a re-read throws focus back to the heading',
     LIST, '    headingRef.current?.focus();\n  }, []);',
     '    headingRef.current?.focus();\n  }, [reads]);', 'own'),
    ('TR-T104-33 the amount is not trimmed',
     FORM, 'toBaseUnits(amountText.trim(), decimals)',
     'toBaseUnits(amountText, decimals)', 'own'),
    ('TR-T104-34 the chain sent is always ETHEREUM',
     FORM, '    const body = {\n      chain,\n',
     "    const body = {\n      chain: 'ETHEREUM' as const,\n", 'own'),
    ('TR-T104-35 toBaseUnits keeps too many fraction digits',
     AMT, '  if (fraction.length > decimals) return null;\n',
     '', 'own'),
    ('TR-T104-36 toBaseUnits sends a zero',
     AMT, "  return digits === '' ? null : digits;",
     "  return digits === '' ? '0' : digits;", 'own'),
    ('TR-T104-37 toBaseUnits keeps leading zeros',
     AMT, "  const digits = `${whole}${fraction.padEnd(decimals, '0')}`.replace(/^0+/, '');",
     "  const digits = `${whole}${fraction.padEnd(decimals, '0')}`;", 'own'),
    ('TR-T104-38 toBaseUnits takes a leading point',
     AMT, '  const match = /^(\\d+)(?:\\.(\\d+))?$/.exec(text);',
     '  const match = /^(\\d*)(?:\\.(\\d+))?$/.exec(text);', 'own'),
    ('TR-T104-39 toBaseUnits takes a trailing point',
     AMT, '  const match = /^(\\d+)(?:\\.(\\d+))?$/.exec(text);',
     '  const match = /^(\\d+)(?:\\.(\\d*))?$/.exec(text);', 'own'),
    ('TR-T104-40 toBaseUnits truncates instead of refusing',
     AMT, "  if (fraction.length > decimals) return null;\n  const digits = `${whole}${fraction.padEnd(decimals, '0')}`",
     "  const digits = `${whole}${fraction.slice(0, decimals).padEnd(decimals, '0')}`", 'own'),
    ('TR-T104-41 the option is a checkbox, not a radio',
     OPT, '        type="radio"\n',
     '        type="checkbox"\n', 'own'),
    ('TR-T104-42 each option has its own name',
     OPT, '        name={name}\n',
     '        name={value}\n', 'own'),
    ('TR-T104-43 the group is never marked invalid',
     GRP, '      aria-invalid={ariaInvalid}\n',
     '', 'own'),
    ('TR-T104-44 the group names no refusal line',
     GRP, '      aria-describedby={describedBy}\n',
     '', 'own'),
    ('TR-T104-45 the chain refusal reads the token line',
     FORM, "  chain: 'invoiceCreate.chainRequired',\n",
     "  chain: 'invoiceCreate.tokenRequired',\n", 'own'),
    ('TR-T104-46 the not-created copy is not the frozen sentence',
     CAT, "    notCreated: 'The invoice was not created. Check the details and try again.',",
     "    notCreated: 'Something went wrong.',", 'own'),
    ('TR-T104-47 the refusal line is not the one the field points at',
     FORM, '    ? <Text id={refusalId(field)}>{t(REFUSAL_KEYS[field])}</Text> : null);',
     '    ? <Text>{t(REFUSAL_KEYS[field])}</Text> : null);', 'own'),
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


# PASS 2 - aimed at the 18 cases pass 1 left unreached by any row but the canary (07 §3). Row 53's first form (a
# fake boundary object) crashed every POST and killed 26 cases; it is replaced by the raw client, which only drops the boundary.
MUTANTS += [
    ('TR-T104-48 toBaseUnits is unanchored: any text holding a number is shifted',
     AMT, '  const match = /^(\\d+)(?:\\.(\\d+))?$/.exec(text);',
     '  const match = /(\\d+)(?:\\.(\\d+))?/.exec(text);', 'own'),
    ('TR-T104-49 toBaseUnits pads the fraction on the wrong side',
     AMT, "fraction.padEnd(decimals, '0')",
     "fraction.padStart(decimals, '0')", 'own'),
    ('TR-T104-50 toBaseUnits refuses a whole number at 0 decimals (>= for >)',
     AMT, '  if (fraction.length > decimals) return null;\n',
     '  if (fraction.length >= decimals) return null;\n', 'own'),
    ('TR-T104-51 toBaseUnits shifts through a float',
     AMT, "  return digits === '' ? null : digits;",
     "  return digits === '' ? null : BigInt(Math.round(Number(text) * 10 ** decimals)).toString();", 'own'),
    ('TR-T104-52 the form also calls fetch on its own',
     FORM, "    announce('creating');\n",
     "    announce('creating');\n    void fetch('/api/v1/invoices', { method: 'HEAD' }).catch(() => undefined);\n", 'own'),
    ('TR-T104-53 the POST goes through the raw generated client, with no session boundary (no bearer, no 401 hand-off)',
     FORM, ("import { createPaymentsApi } from '../../api/client';\n", '    void createPaymentsApi(tabSessionBoundary(navigate))\n'),
     ("import { createPaymentsClient } from '@themistra/api-client';\nimport { createPaymentsApi } from '../../api/client';\n", '    void (createPaymentsClient() as ReturnType<typeof createPaymentsApi>)\n'), 'own'),
    ('TR-T104-54 the form is shown only when the list failed',
     LIST, '      <InvoiceCreateForm onStatus={setCreateStatus} onCreated={() => setReads((n) => n + 1)} />\n',
     "      {list.kind === 'failed' ? <InvoiceCreateForm onStatus={setCreateStatus} onCreated={() => setReads((n) => n + 1)} /> : null}\n", 'own'),
]

# PHASE 9/10 - Kimi's review claimed a key-leak case and a tasks.md record that did not exist; both added (AC7).
# Row 55 measured alone 2026-12-19: 19 cases killed, the new key-leak case among them. The tasks.md record is
# outside REVERT_PATHS, so it is measured by hand (09 §2), never by this file.
MUTANTS += [
    ('TR-T104-55 a refusal line shows its key name, not the copy',
     FORM, '{t(REFUSAL_KEYS[field])}</Text> : null);',
     '{REFUSAL_KEYS[field]}</Text> : null);', 'own'),
]

if __name__ == "__main__":
    sys.exit(main())
