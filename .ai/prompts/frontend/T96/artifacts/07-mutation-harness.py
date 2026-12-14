"""T96 mutation harness - R27: listRoleTemplates, every template in ADMIN's template catalogue.

SIXTIETH COPY of the machinery (OQ-T32-4). From its `as_tuple` definition to its final return, byte-identical to
T95's and copied to that line only.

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

TPL = "frontend/src/features/admin/TemplateCatalogue.tsx"
CATALOGUE = "frontend/src/i18n/catalogue.ts"
SCREEN = "frontend/src/features/admin/AdminScreen.tsx"

REVERT_PATHS = ["frontend/src"]

OWN_TESTS = [
    "src/features/admin/adminOperation_listRoleTemplates_matchesRoleMatrix.test.tsx",
]
CANARIES = {"TR-T96-1"}
UNFALSIFIABLE = set()

FILES = []
KNOWN_ENVIRONMENTAL_FAILURES = set()
EXPECTED_BASELINE_FAILURES = 0  # of 3222

MUTANTS = [
    ('TR-T96-1 CANARY: the templates are never read',
     TPL, '  useEffect(() => {\n    loadTemplates();\n',
     '  useEffect(() => {\n', 'own'),
    ('TR-T96-2 COMPLIANCE gets the catalogues too',
     SCREEN, '      {isAdmin ? <RoleCatalogue /> : null}\n',
     '      {isAdmin || isCompliance ? <RoleCatalogue /> : null}\n', 'own'),
    ("TR-T96-3 templates not sorted: the server's order",
     TPL, '  return templates.sort((x, y) => byCodeUnit(x.name, y.name));',
     '  return templates;', 'own'),
    ('TR-T96-4 templates sorted case-insensitively',
     TPL, '  return templates.sort((x, y) => byCodeUnit(x.name, y.name));',
     "  return templates.sort((x, y) => x.name.localeCompare(y.name, 'en', { sensitivity: 'base' }));", 'own'),
    ("TR-T96-5 a template's roles not sorted",
     TPL, '      roleNames: [...(roleNames as string[])].sort(byCodeUnit),',
     '      roleNames: [...(roleNames as string[])],', 'own'),
    ("TR-T96-6 a template's roles sorted case-insensitively",
     TPL, '      roleNames: [...(roleNames as string[])].sort(byCodeUnit),',
     "      roleNames: [...(roleNames as string[])].sort((x, y) => x.localeCompare(y, 'en', { sensitivity: 'base' })),", 'own'),
    ('TR-T96-7 a non-array body is accepted as empty',
     TPL, 'function readTemplates(data: unknown): Template[] | null {\n  if (!Array.isArray(data)) return null;',
     'function readTemplates(data: unknown): Template[] | null {\n  if (!Array.isArray(data)) return [];', 'own'),
    ('TR-T96-8 a null element is skipped, not refused',
     TPL, "    if (typeof item !== 'object' || item === null) return null;\n    const { name, description, roleNames }",
     "    if (typeof item !== 'object' || item === null) continue;\n    const { name, description, roleNames }", 'own'),
    ('TR-T96-9 a non-string name is accepted',
     TPL, "    if (typeof name !== 'string') return null;\n    if (!Array.isArray(roleNames)",
     '    if (name === undefined) return null;\n    if (!Array.isArray(roleNames)', 'own'),
    ('TR-T96-10 a missing roleNames is accepted as none',
     TPL, "    if (!Array.isArray(roleNames) || !roleNames.every((each) => typeof each === 'string')) return null;",
     "    if (roleNames !== undefined && (!Array.isArray(roleNames) || !roleNames.every((each) => typeof each === 'string'))) return null;", 'own'),
    ('TR-T96-11 a non-array roleNames is accepted',
     TPL, "    if (!Array.isArray(roleNames) || !roleNames.every((each) => typeof each === 'string')) return null;",
     "    if (Array.isArray(roleNames) && !roleNames.every((each) => typeof each === 'string')) return null;", 'own'),
    ('TR-T96-12 a non-string role is accepted',
     TPL, "    if (!Array.isArray(roleNames) || !roleNames.every((each) => typeof each === 'string')) return null;",
     '    if (!Array.isArray(roleNames)) return null;', 'own'),
    ('TR-T96-13 an empty roleNames refuses the read',
     TPL, "    if (!Array.isArray(roleNames) || !roleNames.every((each) => typeof each === 'string')) return null;",
     "    if (!Array.isArray(roleNames) || roleNames.length === 0 || !roleNames.every((each) => typeof each === 'string')) return null;", 'own'),
    ('TR-T96-14 an empty description is shown as empty',
     TPL, "      description: typeof description === 'string' && description !== '' ? description : null,",
     "      description: typeof description === 'string' ? description : null,", 'own'),
    ('TR-T96-15 a non-string description is shown raw',
     TPL, "      description: typeof description === 'string' && description !== '' ? description : null,",
     "      description: description === '' || description === undefined || description === null ? null : String(description),", 'own'),
    ('TR-T96-16 a stale read lands',
     TPL, '        if (listGeneration.current !== issued) return;\n        const templates',
     '        const templates', 'own'),
    ('TR-T96-17 PREDICTED SURVIVOR: a 401 shows the could-not-load line (EQUIVALENT: the session boundary has already replaced the screen)',
     TPL, "        else if (response.status !== 401) setList({ kind: 'failed' });",
     "        else setList({ kind: 'failed' });", 'survivor'),
    ('TR-T96-18 a transport failure leaves it loading',
     TPL, "        if (listGeneration.current === issued) setList({ kind: 'failed' });",
     '        if (listGeneration.current === issued) return;', 'own'),
    ('TR-T96-19 a non-200 with an array body is shown',
     TPL, '        const templates = response.status === 200 ? readTemplates(data) : null;',
     '        const templates = readTemplates(data);', 'own'),
    ('TR-T96-20 no re-read after a create',
     TPL, "      if (kind === 'succeeded' || kind === 'failed') loadTemplates();\n",
     '', 'own'),
    ('TR-T96-21 re-read after every outcome',
     TPL, "      if (kind === 'succeeded' || kind === 'failed') loadTemplates();",
     '      loadTemplates();', 'own'),
    ('TR-T96-22 no re-read after a failed create',
     TPL, "      if (kind === 'succeeded' || kind === 'failed') loadTemplates();",
     "      if (kind === 'succeeded') loadTemplates();", 'own'),
    ('TR-T96-23 a re-read blanks the list to loading',
     TPL, "    const issued = listGeneration.current;\n    void createAuthApi(tabSessionBoundary(navigate))\n      .GET('/admin/role-templates')",
     "    const issued = listGeneration.current;\n    setList({ kind: 'loading' });\n    void createAuthApi(tabSessionBoundary(navigate))\n      .GET('/admin/role-templates')", 'own'),
    ('TR-T96-24 padded names are not marked',
     TPL, "  const shown = (name: string) => (name === name.trim() ? name : t('admin.roleNamePadded', { roleName: name }));",
     '  const shown = (name: string) => name;', 'own'),
    ('TR-T96-25 every name is marked',
     TPL, "  const shown = (name: string) => (name === name.trim() ? name : t('admin.roleNamePadded', { roleName: name }));",
     "  const shown = (name: string) => t('admin.roleNamePadded', { roleName: name });", 'own'),
    ("TR-T96-26 a template's name is not marked",
     TPL, "<FieldListItem label={t('admin.templateListNameLabel')}>{shown(template.name)}</FieldListItem>",
     "<FieldListItem label={t('admin.templateListNameLabel')}>{template.name}</FieldListItem>", 'own'),
    ("TR-T96-27 a template's roles are not marked",
     TPL, ": template.roleNames.map(shown).join(', ')}",
     ": template.roleNames.join(', ')}", 'own'),
    ('TR-T96-28 roles joined without a space',
     TPL, ": template.roleNames.map(shown).join(', ')}",
     ": template.roleNames.map(shown).join(',')}", 'own'),
    ('TR-T96-29 no roles shows empty, not None',
     TPL, "{template.roleNames.length === 0 ? t('admin.rolesNone') : template.roleNames.map(shown).join(', ')}",
     "{template.roleNames.map(shown).join(', ')}", 'own'),
    ('TR-T96-30 descriptions are never shown',
     TPL, "                {template.description ?? t('admin.rolesNone')}",
     "                {t('admin.rolesNone')}", 'own'),
    ('TR-T96-31 the empty list renders an empty list, not the line',
     TPL, "      {list.kind === 'loaded' && list.templates.length > 0 ? (",
     "      {list.kind === 'loaded' ? (", 'own'),
    ('TR-T96-32 no empty line',
     TPL, "      {list.kind === 'loaded' && list.templates.length === 0 ? <Text>{t('admin.templateListEmpty')}</Text> : null}\n",
     '', 'own'),
    ('TR-T96-33 no loading line',
     TPL, "      {list.kind === 'loading' ? <Text>{t('admin.templateListLoading')}</Text> : null}\n",
     '', 'own'),
    ('TR-T96-34 no could-not-load line',
     TPL, "      {list.kind === 'failed' ? <Text>{t('admin.templateListFailed')}</Text> : null}\n",
     '', 'own'),
    ('TR-T96-35 the list is labelled as the role list',
     TPL, "        <EntryList label={t('admin.templateListLabel')}>",
     "        <EntryList label={t('admin.roleListLabel')}>", 'own'),
    ('TR-T96-36 the list is read twice on arrival',
     TPL, '  useEffect(() => {\n    loadTemplates();\n',
     '  useEffect(() => {\n    loadTemplates();\n    loadTemplates();\n', 'own'),
    ("TR-T96-37 the empty line's key is misspelled (a key name reaches the screen)",
     TPL, "<Text>{t('admin.templateListEmpty')}</Text>",
     "<Text>{t('admin.templateListEmptyy')}</Text>", 'own'),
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
