"""T89 mutation harness - R27: assignRole, on ADMIN's lookup.

FIFTY-THIRD COPY of the machinery (OQ-T32-4). From its `as_tuple` definition to its final return, byte-identical to
T88's and copied to that line only.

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

LOOKUP = "frontend/src/features/admin/AccountLookup.tsx"
CATALOGUE = "frontend/src/i18n/catalogue.ts"
SCREEN = "frontend/src/features/admin/AdminScreen.tsx"

REVERT_PATHS = ["frontend/src"]

OWN_TESTS = [
    "src/features/admin/adminOperation_assignRole_matchesRoleMatrix.test.tsx",
]
CANARIES = {"TR-T89-1"}
UNFALSIFIABLE = set()

FILES = []
KNOWN_ENVIRONMENTAL_FAILURES = set()
EXPECTED_BASELINE_FAILURES = 0  # of 3005

MUTANTS = [
    ('TR-T89-1 CANARY: Assign is offered nowhere',
     LOOKUP, "  assignRole: (shown) => shown.status !== 'DELETED',",
     '  assignRole: () => false,', 'own'),
    ('TR-T89-2 Assign is offered on DELETED too',
     LOOKUP, "  assignRole: (shown) => shown.status !== 'DELETED',",
     '  assignRole: () => true,', 'own'),
    ('TR-T89-3 Confirm sends the live field, not the snapshot',
     LOOKUP, 'onClick={() => confirmAction(confirmingAction, account.accountUuid, pendingRoleName)}',
     'onClick={() => confirmAction(confirmingAction, account.accountUuid, roleName.trim())}', 'own'),
    ('TR-T89-4 the step follows the live field',
     LOOKUP, '{ accountUuid: account.accountUuid, roleName: pendingRoleName })}',
     '{ accountUuid: account.accountUuid, roleName: roleName.trim() })}', 'own'),
    ('TR-T89-5 the name is not trimmed',
     LOOKUP, '    const name = roleName.trim();\n',
     '    const name = roleName;\n', 'own'),
    ('TR-T89-6 the name is upper-cased',
     LOOKUP, '    const name = roleName.trim();\n',
     '    const name = roleName.trim().toUpperCase();\n', 'own'),
    ('TR-T89-7 a 204 is not success',
     LOOKUP, "if (status === (name === 'assignRole' ? 204 : 200))",
     'if (status === 200)', 'own'),
    ('TR-T89-8 no re-read after a 204',
     LOOKUP, "        if (kind === 'succeeded' || kind === 'failed') loadRoles(target);",
     "        if (kind === 'failed') loadRoles(target);", 'own'),
    ('TR-T89-9 no re-read after a failed answer',
     LOOKUP, "        if (kind === 'succeeded' || kind === 'failed') loadRoles(target);",
     "        if (kind === 'succeeded') loadRoles(target);", 'own'),
    ('TR-T89-10 re-read after every answer',
     LOOKUP, "        if (kind === 'succeeded' || kind === 'failed') loadRoles(target);",
     '        loadRoles(target);', 'own'),
    ('TR-T89-11 an assign outcome clears the shown account (T83 D8 applied)',
     LOOKUP, "      if (name === 'assignRole') {\n",
     "      if (name === 'assignRole' && kind === 'succeeded') {\n", 'own'),
    ('TR-T89-12 loadRoles takes no new generation (Kimi 03 §2.1 undone)',
     LOOKUP, '    rolesGeneration.current += 1;\n    const issued = rolesGeneration.current;',
     '    const issued = rolesGeneration.current;', 'own'),
    ('TR-T89-13 a lookup leaves the role name in the field',
     LOOKUP, "    setRoleName('');\n    setRoleNameRefused(false);\n",
     '    setRoleNameRefused(false);\n', 'own'),
    ('TR-T89-14 slash is sendable',
     LOOKUP, 'const UNSENDABLE_ROLE_NAME = /[/\\\\%;]/;',
     'const UNSENDABLE_ROLE_NAME = /[\\\\%;]/;', 'own'),
    ('TR-T89-15 percent is sendable',
     LOOKUP, 'const UNSENDABLE_ROLE_NAME = /[/\\\\%;]/;',
     'const UNSENDABLE_ROLE_NAME = /[/\\\\;]/;', 'own'),
    ('TR-T89-16 semicolon is sendable',
     LOOKUP, 'const UNSENDABLE_ROLE_NAME = /[/\\\\%;]/;',
     'const UNSENDABLE_ROLE_NAME = /[/\\\\%]/;', 'own'),
    ('TR-T89-17 backslash is sendable',
     LOOKUP, 'const UNSENDABLE_ROLE_NAME = /[/\\\\%;]/;',
     'const UNSENDABLE_ROLE_NAME = /[/%;]/;', 'own'),
    ('TR-T89-18 too wide: a dot anywhere is refused',
     LOOKUP, 'const UNSENDABLE_ROLE_NAME = /[/\\\\%;]/;',
     'const UNSENDABLE_ROLE_NAME = /[/\\\\%;.]/;', 'own'),
    ("TR-T89-19 '.' is sendable",
     LOOKUP, "name !== '.' && name !== '..'",
     "name !== '..'", 'own'),
    ("TR-T89-20 '..' is sendable",
     LOOKUP, "name !== '.' && name !== '..'",
     "name !== '.'", 'own'),
    ('TR-T89-21 65 characters are sendable',
     LOOKUP, 'name.length <= 64',
     'name.length <= 65', 'own'),
    ('TR-T89-22 64 characters are refused',
     LOOKUP, 'name.length <= 64',
     'name.length < 64', 'own'),
    ('TR-T89-23 an empty name is sendable',
     LOOKUP, 'return name.length > 0 && ',
     'return ', 'own'),
    ('TR-T89-24 a refusal leaves an open step open',
     LOOKUP, '    if (!isSendableRoleName(name)) {\n      setConfirmingAction(null);\n',
     '    if (!isSendableRoleName(name)) {\n', 'own'),
    ('TR-T89-25 a sendable name leaves the refusal',
     LOOKUP, '    setRoleNameRefused(false);\n    setPendingRoleName(name);',
     '    setPendingRoleName(name);', 'own'),
    ('TR-T89-26 Assign ignores the in-flight guard',
     LOOKUP, '  function openAssign(): void {\n    if (actionInFlight.current !== null) return;\n',
     '  function openAssign(): void {\n', 'own'),
    ('TR-T89-27 the field is not marked invalid',
     LOOKUP, 'aria-invalid={roleNameRefused}',
     'aria-invalid={false}', 'own'),
    ('TR-T89-28 Enter in the field does nothing',
     LOOKUP, '<Form onSubmit={openAssign}>',
     '<Form onSubmit={() => undefined}>', 'own'),
    ('TR-T89-29 Assign sends to reinstate',
     LOOKUP, "      void client.POST('/admin/accounts/{accountUuid}/roles/{roleName}', {\n        params: { path: { accountUuid: target, roleName: role } }, parseAs: 'stream',\n      })",
     "      void client.POST('/admin/accounts/{accountUuid}/reinstate', {\n        params: { path: { accountUuid: target } }, parseAs: 'stream',\n      })", 'own'),
    ('TR-T89-30 the 409 shows the may-not-hold line',
     LOOKUP, "conflict: 'admin.assignRoleConflictMessage', failed: 'admin.assignRoleFailedMessage',",
     "conflict: 'admin.assignRoleFailedMessage', failed: 'admin.assignRoleFailedMessage',", 'own'),
    ('TR-T89-31 the 404 shows the forbidden line',
     LOOKUP, "notFound: 'admin.assignRoleNotFoundMessage', forbidden: 'admin.assignRoleForbiddenMessage',",
     "notFound: 'admin.assignRoleForbiddenMessage', forbidden: 'admin.assignRoleForbiddenMessage',", 'own'),
    ('TR-T89-32 the line is given no role name',
     LOOKUP, '{ accountUuid: outcome.accountUuid, roleName: outcome.roleName }',
     '{ accountUuid: outcome.accountUuid }', 'own'),
    ('TR-T89-33 Cancel returns focus nowhere',
     LOOKUP, '                  actionButtons.current.assignRole = button;\n',
     '', 'own'),
    ("TR-T89-34 busy line is Suspend's",
     LOOKUP, "    submitting: 'admin.assignRoleSubmitting', succeeded: 'admin.assignRoleSucceededMessage',",
     "    submitting: 'admin.suspendSubmitting', succeeded: 'admin.assignRoleSucceededMessage',", 'own'),
    ("TR-T89-35 the success copy says 'was assigned'",
     CATALOGUE, "    assignRoleSucceededMessage: 'Account {{accountUuid}} holds the role {{roleName}}.',",
     "    assignRoleSucceededMessage: 'The role {{roleName}} was assigned to account {{accountUuid}}.',", 'own'),
    ('TR-T89-36 the refusal line is not rendered',
     LOOKUP, "        {roleNameRefused ? <Text>{t('admin.assignRoleNameRefused')}</Text> : null}\n",
     '', 'own'),
    ('TR-T89-37 PREDICTED SURVIVOR: a 401 shows a failure line (OQ-T85-4)',
     LOOKUP, '      else if (status === 401) finish(null);\n',
     '', 'survivor'),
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


# PASS 2, FROM THE PER-CASE AUDIT: the four offered-on states, COMPLIANCE's absence and the key-leak case had no row.
MUTANTS += [
    ('TR-T89-38 Assign offered only on ACTIVE',
     LOOKUP, "  assignRole: (shown) => shown.status !== 'DELETED',",
     "  assignRole: (shown) => shown.status === 'ACTIVE',", 'own'),
    ('TR-T89-39 Assign not offered on ACTIVE',
     LOOKUP, "  assignRole: (shown) => shown.status !== 'DELETED',",
     "  assignRole: (shown) => shown.status !== 'DELETED' && shown.status !== 'ACTIVE',", 'own'),
    ("TR-T89-40 the step's words name a missing key",
     LOOKUP, "action: 'admin.assignRoleAction', confirmMessage: 'admin.assignRoleConfirmMessage',",
     "action: 'admin.assignRoleAction', confirmMessage: 'admin.assignRoleConfirm',", 'own'),
    ('TR-T89-41 COMPLIANCE also gets the lookup',
     SCREEN, '{isAdmin ? <AccountLookup /> : null}',
     '{isAdmin || isCompliance ? <AccountLookup /> : null}', 'own'),
]


if __name__ == "__main__":
    sys.exit(main())
