"""T70 mutation harness - R11's last clause: the codes are shown WITH an explicit acknowledgement.

THIRTY-FOURTH COPY of the machinery (OQ-T32-4).

IT REVERTS WITH `git checkout`. COMMIT YOUR TESTS FIRST.
REVERT_PATHS IS `frontend/src` ONLY - no contract and no spec mutation.

WHAT THIS HARNESS IS AIMED AT. A gate is the easiest thing in this package to build so that it LOOKS
built. Four failure shapes, and only the first is obvious:

  - THE GATE DOES NOT GATE. Pre-ticked, or the way onward rendered unconditionally. TR-T70-1 and -2.
  - THE GATE IS ONE-WAY. Ticking reveals and unticking does not withhold, which makes the
    acknowledgement an ACTION rather than the STATE R11's word "explicit" asks for. TR-T70-3, -4.
  - THE GATE COSTS THE VISITOR THE CODES. Acknowledging or copying clears the list, which is
    irreversible: the server kept only SHA-256 hashes and T72's regenerate mints a DIFFERENT ten behind a
    password and a live code. TR-T70-5, -6.
  - THE COPY CONTROL LIES. It writes one code, or ten times, or the rendered DOM, or reports success for a
    write that rejected or for an API that is not there. TR-T70-9 to -16. This family is the reason the
    clipboard was worth building: T69 could only ever SCAN for a call, because jsdom has no
    `navigator.clipboard` - so every one of these rows would have been unkillable one task ago.

THREE ROWS EXIST BECAUSE SOMETHING WAS FOUND WHILE WRITING THE TABLE, not afterwards:

  - TR-T70-21 (the label becomes "I understand") had NOTHING to kill when the table was written. Every
    case compared the rendered label against the catalogue value, so a catalogue edit moved both sides and
    nothing failed - T68's own lesson about the one-time warning, arriving a second time in the same
    screen. AC1 gained a claim about the WORDS, and the row kills there.
  - TR-T70-8 (`to="account"`, relative) is the bug the suite found in the implementation. The row exists
    so that the fix cannot be undone by a reader who finds the absolute path noisy.
  - TR-T70-26 (a later-task needle put back into T66's list) is the row that makes AC12's union pin a real
    instrument rather than a statement: `FU-T68-2` was opened because `TR-T68-27` deleted a needle from
    one of three lists and SURVIVED.

EVERY ANCHOR WAS READ OUT OF ITS TARGET WITH grep, NOT TYPED (this project's standing lesson), and
`preflight()` asserts a single match for each before any verdict prints. A 0-match prints BROKEN, and
BROKEN IS NOT A SURVIVOR - the run would still end `survivors: none` with the score overstated.

AND THE PER-CASE AUDIT IS BUILT IN FROM THE START. A kill count answers "did every row die?". It does not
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
BOX = "frontend/src/app/ui/Checkbox.tsx"
CATALOGUE = "frontend/src/i18n/catalogue.ts"
CENSUS = "frontend/src/app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx"
SUITE = "frontend/src/features/mfa/recoveryCodesRequireAcknowledgement.test.tsx"
T66SUITE = "frontend/src/features/mfa/enrollmentBeginShowsProvisioningUriAndQr.test.tsx"
T68SUITE = "frontend/src/features/mfa/voluntaryEnrollmentShowsRecoveryCodesExactlyOnce.test.tsx"
T69SUITE = "frontend/src/features/mfa/recoveryCodesNeverPersistedClientSide.test.tsx"

REVERT_PATHS = ["frontend/src"]

# RE-DERIVED, NOT COPIED. The thirty-third copy of this file arrived with T68's suite still named here,
# which credited twenty-three of T69's rows to the wrong suite while reading as though the column meant
# something. It is the whole point of the own/inherited distinction, so it is the one constant that must
# never be inherited from the file this was copied from.
OWN_TESTS = [
    "src/features/mfa/recoveryCodesRequireAcknowledgement.test.tsx",
]

CANARIES = {"TR-T70-32"}
UNFALSIFIABLE = set()

FILES = []
KNOWN_ENVIRONMENTAL_FAILURES = set()
EXPECTED_BASELINE_FAILURES = 0  # of 2541

MUTANTS = [
    # --- THE GATE DOES NOT GATE ---------------------------------------------------------------------
    ("TR-T70-1 the box arrives already ticked, which acknowledges on the visitor's behalf. R11's word is "
     "EXPLICIT, and this is the cheapest way to satisfy a screenshot and nothing else",
     SCREEN, "  const [acknowledged, setAcknowledged] = useState(false);",
     "  const [acknowledged, setAcknowledged] = useState(true);", "own"),

    ("TR-T70-2 the way onward is rendered unconditionally, so the gate is decoration: the box is there, it "
     "ticks, and it governs nothing",
     SCREEN, "              {acknowledged\n                ? <TextLink to={`/${ACCOUNT_PATH}`}>{t('mfa.accountLinkLabel')}</TextLink>\n                : null}",
     "              <TextLink to={`/${ACCOUNT_PATH}`}>{t('mfa.accountLinkLabel')}</TextLink>", "own"),

    # --- THE GATE IS ONE-WAY ------------------------------------------------------------------------
    ("TR-T70-3 ticking latches: `onChange` ignores its argument and sets true, so unticking the box leaves "
     "the way onward in place. The acknowledgement becomes an ACTION rather than a STATE",
     SCREEN, "                onChange={setAcknowledged}",
     "                onChange={() => setAcknowledged(true)}", "own"),

    ("TR-T70-4 the primitive hands back the VALUE rather than the checked state, so every toggle is the "
     "truthy string 'on' and the gate can never close again",
     BOX, "        onChange={(event) => onChange(event.target.checked)}",
     "        onChange={(event) => onChange(event.target.value as unknown as boolean)}", "own"),

    # --- THE GATE COSTS THE VISITOR THE CODES -------------------------------------------------------
    ("TR-T70-5 acknowledging clears the list. THE MOST DAMAGING ROW IN THE TABLE and the most plausible "
     "implementation: a tidy-minded author hides a secret once the visitor says they have it. There is no "
     "way back - the server kept only SHA-256 hashes",
     SCREEN, "                codes={recoveryCodes}",
     "                codes={acknowledged ? [] : recoveryCodes}", "own"),

    ("TR-T70-6 copying clears the list, so a visitor whose clipboard was silently blocked by policy has "
     "lost ten codes and cannot know it",
     SCREEN, "      () => setCopyOutcome('copied'),",
     "      () => { setCopyOutcome('copied'); setRecoveryCodes([]); },", "own"),

    # --- THE GATE IS IN THE WRONG PLACE -------------------------------------------------------------
    ("TR-T70-7 the gate is rendered for the no-codes branch too, so a visitor whose 200 carried nothing is "
     "asked to confirm they saved codes that were never shown",
     SCREEN, "          {codesMissing ? <Text>{t('mfa.recoveryCodesMissingMessage')}</Text> : (",
     "          {codesMissing ? <><Text>{t('mfa.recoveryCodesMissingMessage')}</Text>"
     "<Checkbox label={t('mfa.recoveryCodesAcknowledgeLabel')} checked={acknowledged} "
     "onChange={setAcknowledged} /></> : (", "own"),

    ("TR-T70-8 THE BUG THE SUITE FOUND IN THIS TASK'S OWN IMPLEMENTATION, put back. `to=\"account\"` is "
     "relative, so react-router resolves it against this screen and produces `/app/account/mfa/account` - "
     "a route that does not exist, reached from the one screen whose content cannot be recovered",
     SCREEN, "                ? <TextLink to={`/${ACCOUNT_PATH}`}>{t('mfa.accountLinkLabel')}</TextLink>",
     "                ? <TextLink to=\"account\">{t('mfa.accountLinkLabel')}</TextLink>", "own"),

    # --- THE COPY CONTROL LIES ----------------------------------------------------------------------
    ("TR-T70-9 the copy writes only the FIRST code. Nine codes silently absent from a clipboard the "
     "application can never read back to check - and the screen reports success",
     SCREEN, "    void clipboard.writeText(recoveryCodes.join('\\n')).then(",
     "    void clipboard.writeText(recoveryCodes[0] ?? '').then(", "own"),

    ("TR-T70-10 a code is written twice, which is what a `map` with an off-by-one or a stray concatenation "
     "produces. Pasting it looks right and is not the set the server minted",
     SCREEN, "    void clipboard.writeText(recoveryCodes.join('\\n')).then(",
     "    void clipboard.writeText([...recoveryCodes, recoveryCodes[0] ?? ''].join('\\n')).then(", "own"),

    ("TR-T70-11 the copy reads the rendered DOM instead of the codes in state, so the clipboard carries the "
     "heading and the one-time warning as well - and whatever a stale render was showing",
     SCREEN, "    void clipboard.writeText(recoveryCodes.join('\\n')).then(",
     "    void clipboard.writeText(document.body.textContent ?? '').join('').then(", "own"),

    ("TR-T70-12 the codes are joined by spaces rather than newlines, so a paste is one 440-character line "
     "and the visitor cannot tell where one code ends",
     SCREEN, "    void clipboard.writeText(recoveryCodes.join('\\n')).then(",
     "    void clipboard.writeText(recoveryCodes.join(' ')).then(", "own"),

    ("TR-T70-13 success is reported OPTIMISTICALLY, before the promise settles. A rejected write then shows "
     "both lines, and the first thing the visitor reads is the false one",
     SCREEN, "    void clipboard.writeText(recoveryCodes.join('\\n')).then(",
     "    setCopyOutcome('copied');\n    void clipboard.writeText(recoveryCodes.join('\\n')).then(", "own"),

    ("TR-T70-14 a REJECTED write is reported as a success. The one thing this line must never say, and the "
     "realistic cause is a permissions policy the visitor cannot see",
     SCREEN, "      () => setCopyOutcome('failed'),\n    );",
     "      () => setCopyOutcome('copied'),\n    );", "own"),

    ("TR-T70-15 an ABSENT clipboard API is reported as a success. jsdom is that case, and so is any "
     "non-secure context: the visitor is told their codes were copied to a clipboard that does not exist",
     SCREEN, "    if (clipboard === undefined) {\n      setCopyOutcome('failed');",
     "    if (clipboard === undefined) {\n      setCopyOutcome('copied');", "own"),

    ("TR-T70-16 a SUCCESSFUL write is reported as a failure, which sends a visitor who is now safe off to "
     "transcribe ten 43-character strings by hand",
     SCREEN, "      () => setCopyOutcome('copied'),",
     "      () => setCopyOutcome('failed'),", "own"),

    ("TR-T70-17 copying ticks the box. The acknowledgement stops being the visitor's own claim and becomes "
     "an inference from an action - which is exactly what R11's word EXPLICIT rules out",
     SCREEN, "      () => setCopyOutcome('copied'),",
     "      () => { setCopyOutcome('copied'); setAcknowledged(true); },", "own"),

    ("TR-T70-18 the gate refuses to open until the codes have been copied, which traps every visitor whose "
     "clipboard is blocked by policy on the one screen they cannot return to",
     SCREEN, "              {acknowledged\n",
     "              {acknowledged && copyOutcome === 'copied'\n", "own"),

    # --- IT IS SENT, OR IT IS KEPT ------------------------------------------------------------------
    ("TR-T70-19 the acknowledgement is POSTed. There is no operation for it in the contract, so this "
     "invents one - and it is the first thing a reader looks for, which is why the absence is asserted",
     SCREEN, "                onChange={setAcknowledged}",
     "                onChange={(next) => { setAcknowledged(next); void createAuthApi(tabSessionBoundary(navigate))"
     ".POST('/accounts/me/mfa/totp', {}); }}", "own"),

    ("TR-T70-20 the acknowledgement is written to sessionStorage so it survives a reload the CODES cannot. "
     "T69's sweep and task 26's inventory should both catch this as well, which is what the own/inherited "
     "column is for",
     SCREEN, "                onChange={setAcknowledged}",
     "                onChange={(next) => { setAcknowledged(next); sessionStorage.setItem('checky.ack', String(next)); }}", "own"),

    # --- THE WORDS ----------------------------------------------------------------------------------
    ("TR-T70-21 the label becomes 'I understand.' - THE ROW WITH NOTHING TO KILL WHEN THIS TABLE WAS "
     "WRITTEN. Every case compared the rendered label against the catalogue value, so a catalogue edit "
     "moved both sides and nothing failed. Understanding is not saving, and R11 asks about an act",
     CATALOGUE, "    recoveryCodesAcknowledgeLabel: 'I have saved my recovery codes somewhere I can get to them.',",
     "    recoveryCodesAcknowledgeLabel: 'I understand.',", "own"),

    ("TR-T70-22 the failure line is replaced by the success line, so a write that did not happen reads as "
     "one that did. A catalogue mutation that moves both sides of a render assertion at once",
     CATALOGUE, "    recoveryCodesCopyFailedMessage: 'Your recovery codes were not copied. Write them down instead.',",
     "    recoveryCodesCopyFailedMessage: 'Your recovery codes were copied.',", "own"),

    ("TR-T70-23 the onward link is labelled 'Finish', which claims to complete something the server "
     "completed before the codes were ever rendered - and invites the belief that they can be fetched again",
     CATALOGUE, "    accountLinkLabel: 'Go to your account',",
     "    accountLinkLabel: 'Finish',", "own"),

    # --- FOCUS AND ORDER ----------------------------------------------------------------------------
    ("TR-T70-24 the box takes focus when it renders, which skips the one-time warning the acknowledgement "
     "is ABOUT and takes the visitor's position away from them twice in one render",
     (BOX, SCREEN),
     ("        onChange={(event) => onChange(event.target.checked)}",
      "                checked={acknowledged}"),
     ("        onChange={(event) => onChange(event.target.checked)}\n        autoFocus",
      "                checked={acknowledged}"), "own"),

    ("TR-T70-25 the acknowledgement is rendered BEFORE the codes it is about, so a visitor tabbing down is "
     "asked to confirm they saved something they have not reached yet",
     SCREEN,
     ("              <RecoveryCodeList\n                codes={recoveryCodes}\n"
      "                label={t('mfa.recoveryCodesAccessibleName')}\n"
      "                aria-describedby=\"mfa-recovery-warning\"\n              />",
      "              <Checkbox\n                label={t('mfa.recoveryCodesAcknowledgeLabel')}"),
     ("              <RecoveryCodeList\n                codes={recoveryCodes}\n"
      "                label={t('mfa.recoveryCodesAccessibleName')}\n"
      "                aria-describedby=\"mfa-recovery-warning\"\n              />\n"
      "              <Checkbox label={t('mfa.recoveryCodesAcknowledgeLabel')} checked={acknowledged} "
      "onChange={setAcknowledged} />",
      "              <Checkbox\n                label={t('mfa.recoveryCodesAcknowledgeLabel')}"), "own"),

    # --- THE PRIMITIVE ------------------------------------------------------------------------------
    ("TR-T70-26 the checkbox stops pointing at the one-time warning, so a visitor who arrives at it by "
     "rotor is asked to confirm they saved something with no idea why it cannot be shown again",
     SCREEN, "shown again. */\n                aria-describedby=\"mfa-recovery-warning\"\n              />",
     "shown again. */\n              />", "own"),

    ("TR-T70-27 the label is no longer associated with the control, so it announces as an unnamed checkbox "
     "and the accessible name R11's 'explicit' depends on is gone",
     BOX, "    <label htmlFor={id} className=", "    <label className=", "own"),

    ("TR-T70-28 the primitive accepts a className, which is rule 1 of the design-system layer and the one "
     "a type is supposed to make unrepresentable",
     BOX, "  'aria-describedby'?: string;\n}>(function Checkbox({ label, checked, onChange, 'aria-describedby': describedBy }, ref) {",
     "  'aria-describedby'?: string;\n  className?: string;\n}>(function Checkbox({ label, checked, onChange, 'aria-describedby': describedBy }, ref) {", "own"),

    ("TR-T70-29 the box drops below the 24px target the whole row in the token table argues for - on the "
     "one control standing between a visitor and a secret shown once. EXPECTED INHERITED, and that is the "
     "right answer rather than a gap: the design-system suite's per-primitive utility table is where a "
     "rendered className is already asserted, so a second copy here would be the decoration this project "
     "calls 'nothing asserts this vs HERE'. T70's AC17 cites that row by name instead",
     BOX, "        className=\"h-6 w-6 shrink-0", "        className=\"h-3 w-3 shrink-0", "inherited"),

    ("TR-T70-30 the seventeenth primitive is MISSPELLED in the census list, so nothing counts the real one "
     "and the next primitive lands in a census that is already wrong.\n"
     "     A RENAME RATHER THAN A DELETION, AND THE FIRST RUN IS WHY. Deleting the row printed BROKEN - "
     "'2541 of 2542 ran, a file did not LOAD' - which was WRONG: `it.each(PRIMITIVES)` at the census "
     "suite's line 815 generates one test per primitive, so removing one removed one TEST. The heuristic "
     "that a dropped total means a file failed to collect has a second cause nobody had met: a "
     "table-driven case whose table shrank. A rename keeps the count identical and the kill real",
     CENSUS, "  'Checkbox',", "  'Chekbox',", "own"),

    # --- THE INSTRUMENTS --------------------------------------------------------------------------
    ("TR-T70-31 `/acknowledge/i` is put back into T66's scope scan. `FU-T68-2` exists because T68's "
     "equivalent row SURVIVED: a needle can be added to or removed from one of three lists and the other "
     "two make the change invisible, because the UNION is what holds",
     T66SUITE, "        /\\bdisable\\b/i, /regenerate/i,\n      ]) {",
     "        /acknowledge/i, /\\bdisable\\b/i, /regenerate/i,\n      ]) {", "own"),

    ("TR-T70-32 CANARY: the driver stops asserting that the codes and the gate rendered. Nothing about the "
     "application changes, and every negative claim in the file - no request, no storage, no focus move, no "
     "onward affordance - becomes free. `TR-T69-18` is why this is pinned by source",
     SUITE,
     ("  for (const code of codes) {\n    expect(text(container), `${code} never rendered, so this case would "
      "be reasoning about an empty screen`)\n      .toContain(code);\n  }\n",
      "  expect(box(container), 'the acknowledgement control never rendered, so every claim below is vacuous')\n"
      "    .not.toBeNull();\n"),
     ("", ""), "own"),

    ("TR-T70-33 T69's clipboard scan is gutted - the tree-wide sweep is replaced by an empty list - while "
     "its case TITLE stays exactly as it was.\n"
     "     THE FIRST VERSION OF THIS ROW SURVIVED, and what it taught is sharper than the row: AC14 was "
     "pinning T69's case NAME, and a title is a promise while the assertion is the instrument. The row now "
     "mutates the assertion, and AC14 pins the assertion",
     T69SUITE, "      expect(callers.map(({ path }) => path),", "      expect([].map((path) => path),", "own"),

    ("TR-T70-34 T68's narrowed case is reverted to asserting the screen has no checkbox, which is now "
     "false - the shape a later task takes when it 'fixes' a failing predecessor by restoring its old text",
     T68SUITE, "      expect(list(container), 'nothing rendered, so these claims mean nothing').not.toBeNull();",
     "      expect(container.querySelector('input[type=\"checkbox\"]')).toBeNull();", "own"),

    # --- THE SEVEN ROWS THE PER-CASE AUDIT ASKED FOR ----------------------------------------------
    # A kill count answers "did every row die?". It does not answer "is every case measured?". At 34/34
    # with no survivors and no disagreements, SEVEN of this suite's thirty-seven cases were targeted by no
    # row at all - and every one of the seven turned out to be targetable, which is the only way to tell a
    # case that is hard to mutate from a case that asserts nothing.

    ("TR-T70-36 a `beforeunload` handler is registered, which is the obvious reading of 'require an "
     "acknowledgement' and the one this task refused: the browser words the dialog, it fires when the "
     "codes are already lost, and it turns a deliberateness device into a barrier that cannot be honest",
     SCREEN, "  function copyCodes(): void {",
     "  useEffect(() => {\n    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };\n"
     "    window.addEventListener('beforeunload', warn);\n"
     "    return () => window.removeEventListener('beforeunload', warn);\n  }, []);\n\n"
     "  function copyCodes(): void {", "own"),

    ("TR-T70-37 leaving the screen RECORDS an acknowledgement, so closing the tab counts as acknowledging - "
     "which is the inference R11's word EXPLICIT exists to forbid, written as a cleanup nobody reads",
     SCREEN, "  function copyCodes(): void {",
     "  useEffect(() => () => { sessionStorage.setItem('checky.ack', 'left'); }, []);\n\n"
     "  function copyCodes(): void {", "own"),

    ("TR-T70-38 the copy control becomes a `SubmitButton`, so a `type=\"submit\"` control is awaiting the "
     "visitor after a flow that has nothing left to submit - and T68's surviving claim becomes false",
     SCREEN, "              <ActionButton onClick={copyCodes}>{t('mfa.recoveryCodesCopyAction')}</ActionButton>",
     "              <SubmitButton>{t('mfa.recoveryCodesCopyAction')}</SubmitButton>", "own"),

    ("TR-T70-39 the fixture codes stop being shaped like real ones - short, speakable, no confusables - so "
     "every case below them measures a string no visitor would ever struggle to transcribe, and the whole "
     "argument for building a copy control at all disappears from the file",
     SUITE, "const CODES = Array.from({ length: 10 }, (_, i) =>\n"
     "  `ZQXJ${i}lI1O0_-${'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMN'}`.slice(0, 43));",
     "const CODES = Array.from({ length: 10 }, (_, i) => `code-${i}`);", "own"),

    ("TR-T70-40 a limit is deleted from the header - the one saying the gate is a deliberateness device "
     "rather than a barrier. A page of green then reads as proof that a visitor cannot lose their codes, "
     "which is the opposite of what this suite measures",
     SUITE, " * **SO THE GATE IS A DELIBERATENESS DEVICE, NOT A BARRIER**",
     " * **SO THE GATE IS WHAT STOPS A VISITOR LOSING THEIR CODES**", "own"),

    ("TR-T70-41 the header stops quoting the clause it enforces, so the suite is left enforcing a rule "
     "nobody wrote - the failure mode T69's AC15 exists for, where L3's token rule quietly becomes the "
     "authority for a recovery-code claim",
     SUITE, 'show the ten recovery codes exactly once "with an explicit acknowledgement".**',
     'show the ten recovery codes exactly once.**', "own"),

    ("TR-T70-42 the scope table cites T99 where it means T71.\n"
     "     IT SURVIVED THE FIRST RUN, and the reason is worth more than the row: AC12's citation check "
     "asserted only that a line beginning `99. ` exists in tasks.md - and it does, "
     "`invoiceAmountRenderedAsDecimalStringOnly`. A citation check that COUNTS rather than READS accepts "
     "any number the spec happens to have. Each row now carries the verification name the spec gives its "
     "task, which is the identifier package.md keys on",
     SUITE, "        task: 'T71 - disable MFA, which needs the password step',",
     "        task: 'T99 - disable MFA, which needs the password step',", "own"),

    # --- THE ROW PHASE 9 ADDED ----------------------------------------------------------------------
    ("TR-T70-43 the copy outcome is moved OUT of the live region and rendered beside the copy control "
     "instead. Nothing a sighted visitor sees changes: the sentence is still on the screen, in the same "
     "words, at almost the same place. What changes is that it is never ANNOUNCED - and announcing it is "
     "the whole reason it exists, because the codes stay on screen whether the write succeeded or not, so "
     "a visitor who cannot see the screen has no other signal at all.\n"
     "     PHASE 9 FOUND THIS, AND KIMI'S FOURTEEN POSITIVES DID NOT: every case asserted through "
     "`text(container)`, which is satisfied by the line rendering anywhere",
     SCREEN,
     ("        {copyOutcome === 'copied' ? <Text>{t('mfa.recoveryCodesCopiedMessage')}</Text> : null}\n"
      "        {copyOutcome === 'failed' ? <Text>{t('mfa.recoveryCodesCopyFailedMessage')}</Text> : null}\n",
      "              <ActionButton onClick={copyCodes}>{t('mfa.recoveryCodesCopyAction')}</ActionButton>"),
     ("",
      "              <ActionButton onClick={copyCodes}>{t('mfa.recoveryCodesCopyAction')}</ActionButton>\n"
      "              {copyOutcome === 'copied' ? <Text>{t('mfa.recoveryCodesCopiedMessage')}</Text> : null}\n"
      "              {copyOutcome === 'failed' ? <Text>{t('mfa.recoveryCodesCopyFailedMessage')}</Text> : null}"),
     "own"),

    ("TR-T70-35 a later task's word is added to the screen, which is what AC12's union exists to catch - and "
     "the only instrument in the tree that now states that union rather than a third of it",
     SCREEN, "  const [code, setCode] = useState('');",
     "  const [code, setCode] = useState('');\n  const regenerate = false;\n  void regenerate;", "own"),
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
