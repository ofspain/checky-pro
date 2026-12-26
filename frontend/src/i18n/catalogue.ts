/** The English catalogue: every user-facing string in the SPA lives here (L11, O3). */
export const en = {
  rateLimit: {
    message: 'Too many requests right now. Wait a moment, then try again.',
    dismiss: 'Dismiss',
  },
  // In the order a visitor meets them, not alphabetical, so a translator reads the screen rather than a list.
  // Deliberately neutral: nothing here discloses whether an account exists or what the sign-in page will ask for
  // (L4), and nothing promises a password step, because which factors are required is the server's to decide (L2).
  signIn: {
    heading: 'Sign in',
    explanation: 'Continue to the secure sign-in page to enter your details.',
    action: 'Continue to sign in',
    starting: 'Taking you to the sign-in page…',
    failed: 'Sign-in could not be started. Try again.',
    // Shown after a callback is discarded (R8). Neutral by requirement: it names no cause, so a missing
    // parameter, an expired attempt and a forged link are indistinguishable to the visitor (L4).
    discarded: 'Your sign-in did not complete. Try again.',
    // 2026-12-24: the way off this screen for a visitor with no account. The reset link is on the server's page (L2).
    registerLink: 'New here? Create an account',
    // Shown when a session that HAD completed is no longer usable and renewal could not recover it (R22,
    // task 33). It is a separate sentence from `discarded` because that one says sign-in did not complete,
    // which here would be false - the visitor signed in, possibly hours ago. It names the EVENT and never a
    // cause: a locked, suspended or deleted account, an expired token and an unreachable server all end a
    // session the same way and all read this same line (L4). "Sign in again." and not "Continue to sign in."
    // because the latter is verbatim the button beside it.
    sessionEnded: 'Your session has ended. Sign in again.',
  },
  // The callback is a transient screen. It says what is happening, never that sign-in has succeeded - the flow
  // is not finished until the token exchange, which is task 20.
  callback: {
    heading: 'Finishing sign-in',
    working: 'Checking your sign-in…',
  },
  // The signed-out landing (task 37), last of the three a visitor meets. NOTHING in the spec package specifies
  // these words - R19 governs the clearing and the end-session call, L14 only that the route exists and is
  // public - so they are derived from L4 and modelled on `signIn.sessionEnded`, which names an EVENT and never
  // a cause. The constraint that shaped them is less obvious than L4: this screen is reachable by typing its
  // URL, so it can be read by a visitor whose tab still holds a token, and it cannot verify otherwise without
  // becoming a status view L4 forbids. So no string here asserts what is true of the visitor's session.
  signedOut: {
    // A page label, not a status report. Not "You have been signed out", not "successfully", and not "of all
    // devices" - each of those is a claim about state this screen cannot check.
    heading: 'Signed out',
    // An INVITATION, which is what carries the burden above: it says nothing about what is currently true, so
    // it is true for someone who has just signed out AND for someone who arrived here holding a token.
    // `signIn.sessionEnded`'s "Your session has ended" was considered and rejected for exactly that reason.
    explanation: 'Sign in again whenever you are ready.',
    // Deliberately NOT `signIn.action`'s "Continue to sign in", which promises the hand-over to the
    // server-hosted flow. This only returns the visitor to the sign-in screen, whose heading it matches.
    action: 'Sign in',
  },
  // The first screen behind the gate (task 174). Two strings, and the shortness is the decision: nothing in
  // the package specifies this copy, so the brief froze the minimum that is not blank and put it here, where
  // the owner can rewrite it without touching a component or a test that asserts behaviour (D7, OQ-T174-1).
  //
  // NOTHING HERE MAY DEPEND ON WHO IS READING IT. No name, no greeting, no account state, no counts - R22
  // forbids a half-authenticated screen, and a screen that greeted a visitor by name would have to get that
  // name from somewhere. The only places it could come from are the access token, which R20 forbids reading,
  // and `/userinfo` or `/accounts/me` - whose READERS are tasks 30's and 31's and have never had a caller
  // (OQ-T33-2); task 42 added the shell's chrome and did not change that. This comment said those two
  // endpoints "are task 42's", which was wrong twice over and is corrected here rather than left to mislead
  // the next reader (T42 deviation). What holds either way is that this screen makes no call at all. So the
  // copy is written for a reader this screen knows nothing about, and AC6 enforces that in both the DOM and
  // the import list.
  home: {
    // A label for the place, not a welcome. 'Welcome back' was considered and rejected: it claims the visitor
    // has been here before, which this screen cannot know, and it is the kind of string that invites a name
    // after it.
    heading: 'Home',
    // Says what is true and what is coming, without promising a date or naming a feature. This is the one
    // string most likely to be replaced the moment there is something to show, which is why it is the only
    // sentence here.
    explanation: 'You are signed in. There is nothing here yet.',
  },
  // The authenticated chrome (task 42). ONE KEY, and the one it is not is the reason this comment exists:
  // phase 3's F8 proposed `shell.brand` with a product name in it. Declined. The package names no brand
  // string for a header, and a product name invented in a component is copy the owner cannot change without
  // a code edit - the thing `home` above was put here to avoid. A brand line, if it is ever wanted, is one
  // key here and one `Text` in the layout.
  register: {
    heading: 'Create your account',
    signInLink: 'Already have an account? Sign in',
    emailLabel: 'Email address',
    passwordLabel: 'Password',
    submit: 'Create account',
    // THE TWO THINGS THE SCREEN SAID AFTER THE SUBMIT - and after task 47 only `submitting` is still one of
    // them. `success` is rendered by `RegisterSentScreen` now, which the form navigates to once the call
    // settles, so the words a visitor reads at the end of a registration live one screen away from the form.
    // The key keeps its name and its group: renaming it would churn four pins for no behavioural gain, and
    // this group is where its reservation was written.
    //
    // THAT RESERVATION IS SPENT, AND IT WAS KEPT RATHER THAN REPLACED. Task 43 wrote that "task 47's
    // acknowledgement screen is where that claim gets its own suite"; task 47's phase 3 then proposed a
    // second pair of keys with new wording instead, which would have left this string rendered nowhere while
    // two pins in `screensRenderThroughDesignSystemPrimitivesOnly` still named it - one of them pinning these
    // exact words. The freeze reused it, so this sentence is the one the named suite proves identical for a
    // new address and an already-registered one.
    //
    // It says nothing about whether the address was already registered, which is R2 and L4: the same words
    // either way, because the server answers 202 either way.
    submitting: 'Creating your account…',
    success: 'Check your email to finish creating your account.',
    /**
     * TASK 45, AND THE FIRST INTERPOLATED STRING IN THIS APPLICATION. Task 43 reserved this key's words for
     * this task and said so here; the reservation is spent, and what replaced it is a TEMPLATE rather than
     * a sentence, for one reason: R1's bound lives in `passwordLength.ts`, and a literal "12 to 128" here
     * would be a second copy of it that drifts the day a bound moves. The screen interpolates
     * `ADVISORY_MINIMUM_CODE_POINTS` and `ADVISORY_MAXIMUM_CODE_POINTS`, and a case asserts the rendered
     * numbers ARE those constants - which is the only thing that can tell this string from one with the
     * numbers typed in, since both render identically.
     *
     * IT NAMES THE RULE AND DOES NOT DIAGNOSE THE INPUT (D-T45-2). "Too short" is a verdict, and R1 makes
     * this check ADVISORY - the server is the authority, so the client has no standing to deliver one. It
     * also means ONE string serves both ends of the range and the screen never branches on which bound was
     * missed.
     *
     * "CHARACTERS", NOT "CODE POINTS", and the imprecision is deliberate. R1 counts code points and
     * `tasks.md` itself says "128 characters"; for every password a visitor is likely to type the two
     * agree. They part only for a grapheme cluster built from several code points - a flag, or a family
     * emoji - where this sentence would understate the allowance. Naming the unit precisely would cost
     * every visitor a term they do not know to save a few the surprise that the server resolves anyway.
     */
    passwordGuidance: 'Use a password of {{min}} to {{max}} characters.',
  },
  // The acknowledgement (task 47), and ONE KEY rather than two. The sentence under this heading is
  // `register.success`, reused from the group above rather than rewritten here: task 43 reserved those words
  // for this screen in writing, and a second sentence would have left the first rendered nowhere.
  //
  // 'Check your email' IS AN INSTRUCTION AND NOT A REPORT, which is the whole reason it can be identical for
  // both cases. A heading that reported - 'Account created', or 'Already registered' - would disclose exactly
  // what the server withholds: R2 and L4 exist so a visitor who submits someone else's address learns nothing
  // about whether it has an account. This names what to do next and nothing else.
  //
  // IT REPEATS THE FIRST FOUR WORDS OF THE SENTENCE BELOW IT, DELIBERATELY. Focus moves to this heading on
  // arrival (L11), so it is the first and sometimes the only thing a screen-reader user hears before acting -
  // which means the essential instruction has to be complete inside it, not completed by the paragraph after
  // it. The sentence then supplies the reason. A heading trimmed to avoid the overlap - 'Almost there' - would
  // announce the arrival and leave the instruction to a line the visitor may never reach.
  registerSent: {
    heading: 'Check your email',
  },
  // THE VERIFICATION SCREEN - R3, task 48, and the destination of every verification email the platform has
  // ever sent. `/app/verify` has been a declared route with no element since task 16, so until now that link
  // landed on a blank document.
  //
  // `heading` IS SHOWN IN EVERY STATE, including while the request is in flight and when the link carried no
  // token at all, because the screen has only one heading and it names the screen rather than the outcome.
  // That it still reads as an instruction after the email is verified is OQ-T48-5, raised at the freeze and
  // the owner's to settle - focus lands here (L11), so it is the first thing announced.
  //
  // `success` IS ANNOUNCED RATHER THAN MERELY RENDERED, and that is a property of HOW it is rendered, not of
  // the words. It goes inside a `StatusRegion` that is mounted empty on arrival and filled when the 204
  // lands; that primitive's own header explains why the order matters - a live region mounted at the same
  // moment its text arrives is a new element with content already in it, and a screen reader announces
  // nothing. There is deliberately NO `verifying` key (D3): R3 covers the success state only, and the region
  // has to be mounted and empty anyway for the announcement to work, so its absence costs nothing
  // structurally.
  //
  // TASK 49 ADDED THE FAILURE PAIR, and the sentence above - "no failure key lives here" - was task 48
  // declining to invent R4's copy, not a claim that none would ever exist.
  //
  // **THE MESSAGE NAMES NO REASON, WHICH IS THE WHOLE REQUIREMENT.** L4 demands identical copy across bad,
  // expired and used tokens and across unknown, locked, suspended and deleted accounts, so 'expired',
  // 'already used', 'not found' and 'already verified' are all forbidden here - each would let a visitor
  // distinguish two outcomes by reading one sentence. 'This verification link is not valid' states the
  // outcome without diagnosing it. The backend already collapses every reason into one fixed 400
  // (`AccountExceptionHandler:46-52`), so this copy is the client half of a uniformity the server enforces.
  //
  // **FLAT, NOT NESTED, AND THAT WAS MEASURED.** Phase 3 designed these as `verify.failure.message` and
  // `verify.failure.action`. Phase 5's probe found that shape CRASHES the copy scan in
  // `screensRenderThroughDesignSystemPrimitivesOnly` - `sentence.replace is not a function` - because it
  // flattens this catalogue exactly one level and assumes every value is a string, and a `failure` object
  // would have been the first second-level group in the file. Flat keys keep the grouping legible, keep the
  // reuse path open, and leave the instrument working (D-T49-4).
  //
  // `failureMessage` is the half task 54 reuses: R15's own text says a failed reset "SHALL show the uniform
  // failure of R4". `failureAction` IS STILL THIS SCREEN'S, but the reason has been narrowed by OQ-T54-4:
  // a reset failure does not offer to resend a VERIFICATION EMAIL, which is not the same as offering
  // nothing. R4's uniform failure has two halves and the owner decided R15 imports both, so the reset
  // screen has its own `passwordReset.failureAction` pointing at the reset-request form.
  verify: {
    heading: 'Verify email',
    success: 'Your email has been verified.',
    failureMessage: 'This verification link is not valid.',
    failureAction: 'Resend verification email',
  },
  // R5, TASKS 50/51. Flat, like every group here: task 49 measured that a nested group CRASHES the copy scan
  // in `screensRenderThroughDesignSystemPrimitivesOnly`, which flattens the catalogue exactly one level and
  // then calls `.replace` on each value (D-T49-4).
  //
  // `acknowledgedHeading` IS THE SAME SENTENCE AS `registerSent.heading`, AND IS DELIBERATELY ITS OWN KEY.
  // Measured: no pin in this repository forbids two keys sharing a sentence. Task 47's precedent for reusing
  // one - `register.success`, borrowed by `RegisterSentScreen` - held only because the catalogue itself had
  // RESERVED those words for that screen; nothing reserves anything for resend. Coupling the two would mean
  // an owner editing registration's wording silently changed this screen too.
  resend: {
    heading: 'Resend verification email',
    emailLabel: 'Email address',
    submit: 'Send link',
    submitting: 'Sending…',
    acknowledgedHeading: 'Check your email',
    acknowledgedText: 'If your email is registered, a verification link has been sent.',
    // D-T50-1, THE OWNER'S REVERSAL. Shown only when the request never reached the server, never for an
    // outcome the server reported. It says nothing about the address, because there is nothing it could know.
    unsent: 'We could not send that just now. Try again.',
  },
  // TASK 52 - the password-reset REQUEST form (R14). The voice is `resend`'s exactly, which is correct
  // rather than lazy: the two screens are the same surface - a public form that takes an email, asks the
  // server to send a link, and must say the same thing whether or not the address belongs to an account.
  // Diverging the wording would mean one of the two is phrased wrongly.
  //
  // `acknowledgedHeading` IS BYTE-IDENTICAL TO `registerSent.heading` AND TO `resend.acknowledgedHeading`,
  // which is fine and already true of this catalogue before this task: nothing pins catalogue values as
  // distinct, and three screens legitimately tell a visitor to check their email. Measured, not assumed.
  //
  // `acknowledgedText` is CONDITIONAL on purpose - "if your email is registered" - because L4 forbids the
  // copy from differing by account state, and a sentence that asserted a link HAD been sent would be a
  // claim the screen cannot make. It is the one thing in this section that is load-bearing for R14.
  passwordResetRequest: {
    heading: 'Reset your password',
    emailLabel: 'Email address',
    submit: 'Send reset link',
    submitting: 'Sending…',
    acknowledgedHeading: 'Check your email',
    acknowledgedText: 'If your email is registered, a reset link has been sent.',
    unsent: 'We could not send that just now. Try again.',
  },
  // TASK 53 - the password-reset CONFIRMATION screen, `/app/reset?token=...`. Flat, like every group here,
  // and for the reason D-T49-4 measured rather than assumed: a nested `failure` object would be the first
  // second-level group in this file and CRASHES the copy scan in
  // `screensRenderThroughDesignSystemPrimitivesOnly`, which flattens exactly one level and assumes every
  // value is a string.
  //
  // **`success` IS THE REQUIREMENT, WORD FOR WORD.** R15 says the SPA tells the visitor to sign in again on
  // THIS DEVICE and "SHALL NOT claim that other devices are signed out" - and that prohibition is a
  // statement of FACT, not a matter of tone. Backend R14 revokes refresh-token families only, and for a
  // `checky-spa` login no family is ever created at all, so a cross-device claim here would simply be
  // false. `auth-decisions.md:386` (D-032) records the decision to make it true as DECIDED AND NOT BUILT,
  // which phase 0 confirmed by measurement: Spring Session is not a dependency of `services/auth`. So the
  // sentence below is bounded to this device because that is the only true thing to say, and the suite
  // holds it with a forbidden-word VOCABULARY rather than by asserting one sentence is absent - a claim
  // about other devices can be made in a hundred phrasings.
  //
  // `failureMessage` NAMES NO REASON, which is the whole of L4 here, and it is deliberately the parallel of
  // `verify.failureMessage` - whose own comment records that 'This verification link is not valid' states
  // the outcome without diagnosing it. Task 54 owns proving this failure is uniform; task 53 only has to
  // avoid contradicting it. OQ-T53-5 USED TO BE RECORDED HERE AS A COLLISION, and T54's phase 0 measured
  // that premise false: the contract declares only 204, but the SERVER distinguishes the two - a token
  // rejection is `INVALID_TOKEN` with no detail, a policy rejection is `VALIDATION_ERROR` with one - and
  // `AccountService.resetPassword` runs every token check BEFORE `passwordPolicy.validate`, so they cannot
  // co-occur. What is left is a CONTRACT GAP, not an ambiguity, and task 56 owns it.
  passwordReset: {
    heading: 'Reset your password',
    passwordLabel: 'New password',
    submit: 'Reset password',
    submitting: 'Resetting…',
    success: 'Your password has been reset. Sign in again on this device.',
    successAction: 'Sign in',
    failureMessage: 'This reset link is not valid.',
    // OQ-T54-4: R4 requires a uniform message WITH A NEUTRAL ACTION and the owner decided R15 imports both
    // halves. 'Request a new link' names what the control does without diagnosing why the old one failed -
    // it must stay reason-free, because L4's uniformity covers the action as much as the message.
    failureAction: 'Request a new link',
  },
  // TASK 55 - the change-password form, and the ONLY failure copy in this catalogue that is generic for a
  // reason other than L4. Every other uniform failure here protects an anonymous visitor from learning
  // whether an account exists; this caller already holds the account's token, and the backend's own comment
  // says CURRENT_PASSWORD_MISMATCH is "not enumeration-sensitive (R11)". A specific message would be
  // CORRECT. It is generic because `auth.yaml` declares only 204 for this operation, so the client cannot
  // SEE which failure it was - and a 400 alone cannot say, since a policy violation is also a 400. Tasks 56
  // and 57 own the specific copy once the contract declares it (OQ-T53-5, now on its third endpoint).
  account: {
    heading: 'Change your password',
    currentPasswordLabel: 'Current password',
    newPasswordLabel: 'New password',
    submit: 'Change password',
    submitting: 'Changing…',
    success: 'Your password has been changed.',
    // KEPT, AND ITS ROLE NARROWED BY T56 (D-T55-2 discharged). It was an explicit stand-in for the copy
    // this task now shows; it survives as the UNKNOWN-rejection fallback, for a 400 whose `type` the
    // client does not recognise and for the empty-current-password guard, which never reaches the server.
    failureMessage: 'Your password could not be changed.',
    // OQ-T56-5: its OWN string rather than a reuse of the line above. The whole point of reading `type`
    // is that the two 400s read differently; one string for both would throw that away. The server's own
    // title is "Current password is incorrect" and AccountExceptionHandler notes a mismatch is "not
    // enumeration-sensitive (R11) - the caller is already authenticated as this account".
    mismatchMessage: 'Your current password is incorrect.',
  },
  mfa: {
    heading: 'Set up an authenticator app',
    // THE URI IS THE MANUAL ALTERNATIVE, not a debugging aid (L11). A QR alone is unusable to a screen
    // reader and to anyone whose phone is the device showing this page, so the hint names the choice
    // before the code appears rather than explaining it afterwards.
    manualEntryHint: 'Scan this code with your authenticator app, or enter the setup link below by hand.',
    provisioningUriLabel: 'Setup link',
    // ANNOUNCED, NOT DESCRIBED. A screen reader reads this in place of the image, so it says what the
    // thing IS; the instruction for using it is `manualEntryHint`, which is read as ordinary text.
    qrAccessibleName: 'QR code for setting up your authenticator app',
    submitting: 'Preparing your setup code…',
    // The contract declares ONE response for this operation, a 201, so there is no server copy to show
    // and no `type` to read - this line is the only honest one for every failure. See the screen's header.
    beginFailureMessage: 'Your setup code could not be prepared. Please try again.',
    // TASK 67 - R11's second clause, the confirm step.
    //
    // NOT 'Code' OR 'Six-digit code'. The contract's `TotpCodeRequest` bounds `code` at `maxLength: 20`
    // with no `minLength` and no `pattern`, so the client may not promise six of anything; and a bare
    // 'Code' names the field after its data type rather than after where the visitor gets it, which is the
    // one thing they need to know at this point in the flow.
    totpCodeLabel: 'Code from your authenticator app',
    confirmAction: 'Confirm',
    confirming: 'Checking your code…',
    // ONE LINE FOR FOUR FAILURES, AND IT MAY NOT BLAME THE CODE. `auth.yaml` declares a single 200 for
    // this operation while the server can answer 400 (blank), 401 (wrong or stale code), 404 (no pending
    // enrollment) and 409 (already confirmed) - and there is no declared `type` to tell them apart with.
    // For 404 and 409 the code was never the problem, so 'That code was not accepted' would be false in
    // two of the four cases it covers. This sentence therefore reports the OUTCOME and offers both of the
    // two routes out, because which one applies depends on a distinction the client cannot see.
    confirmFailureMessage: 'We could not confirm your setup. Check the code in your authenticator app and '
      + 'try again, or start the setup again.',
    // IT SAYS THE APP IS SET UP AND STOPS THERE. The 200 carries ten recovery codes, and showing them
    // exactly once is T68's - so this line must be a complete, truthful account of what happened without
    // referring to them, or it would either leak T68's subject or promise something this screen does not
    // deliver.
    confirmSuccessMessage: 'Your authenticator app is set up.',
    // TASK 68's four (R11 clause 3). The codes themselves are NOT keys - they are server-issued secret
    // material shown verbatim, exactly as the provisioning URI is, which is why only their heading, their
    // accessible name and the warning appear here.
    recoveryCodesHeading: 'Your recovery codes',
    // THE ONE-TIME FACT, AND IT OFFERS NO REMEDY, BECAUSE THERE IS NONE. If the visitor loses this render
    // the codes are gone: the server stored only their SHA-256 hashes, and T72's regenerate mints a
    // DIFFERENT set and needs both a password and a live code to do it. Copy saying "you can get them
    // again" would be false, and "contact support" would be a promise this product has not made.
    recoveryCodesWarning: 'Save these now. This is the only time they are shown, and each one works once.',
    recoveryCodesAccessibleName: 'Recovery codes',
    // D6. The enrollment IS confirmed - the server said so - so this is not a failure line and must not
    // read like one. Reporting a failure would be false and would invite a retry that answers 409.
    recoveryCodesMissingMessage: 'Your authenticator app is set up, but we could not show your recovery '
      + 'codes.',
    // TASK 70's five (R11's last clause). THE LABEL NAMES WHAT IS ACKNOWLEDGED, which is the whole of the
    // requirement's word 'explicit': 'I understand' would acknowledge a feeling, and understanding is not
    // saving. This sentence can only be true if the visitor has done the thing the warning above asks for.
    recoveryCodesAcknowledgeLabel: 'I have saved my recovery codes somewhere I can get to them.',
    // A VERB AND ITS OBJECT, AND NOT 'Copy to clipboard': where the codes go after the write is the
    // operating system's business, and naming a destination promises a place this application cannot see.
    recoveryCodesCopyAction: 'Copy codes',
    // PAST TENSE, AND IT STOPS THERE. '...to your clipboard' would assert where they went; the clipboard
    // belongs to the OS the moment the write resolves, and this application can never read it back to
    // check. Reported because the one action on this screen whose result the visitor cannot see is this
    // one: the codes stay on screen whether the write succeeded or not.
    recoveryCodesCopiedMessage: 'Your recovery codes were copied.',
    // NO BLAME AND NO RETRY. The realistic causes are a permissions policy, a non-secure context and a
    // browser that never implemented the API - and clicking again fixes none of them. So this names the
    // alternative instead, which is the same alternative `recoveryCodesWarning` already assumes: the
    // visitor writes them down.
    recoveryCodesCopyFailedMessage: 'Your recovery codes were not copied. Write them down instead.',
    // LABELLED WITH ITS DESTINATION, AND NEVER 'Finish'. The enrollment finished when the server confirmed
    // it - a control claiming to complete something already complete would invite the visitor to believe
    // the codes are recoverable afterwards, which is the one belief this screen must not leave them with.
    accountLinkLabel: 'Go to your account',
    // TASK 71's ten (R12). THE HEADING IS THE SCREEN'S SECOND, AND THE SCREEN STILL RENDERS ONE
    // `Heading` ELEMENT: which words it takes is decided by the response to `begin`, because an enrolled
    // visitor arriving here has nothing to set up and 'Set up an authenticator app' would be a false
    // description of what this page can do for them.
    disableHeading: 'Turn off your authenticator app',
    // IT SAYS WHY BOTH ARE ASKED FOR, which is the whole of R12. Re-entering the password proves the
    // session belongs to the account holder and not to whoever found the laptop; the code proves the app
    // being turned off is the one in their hand. And it says what is lost, because the recovery codes stop
    // working too and nothing on this screen would otherwise tell them.
    disableIntro: 'To turn this off, enter your password and a code from your authenticator app. Your '
      + 'recovery codes will stop working.',
    // 'Your current password', NOT 'Password'. The field is not asking them to choose one; it is asking
    // them to prove they know the one the account already has, and a bare 'Password' on a screen with a
    // code field beside it reads like a sign-in form, which this is not (L2).
    disablePasswordLabel: 'Your current password',
    // NAMES THE OUTCOME. 'Submit' would name the mechanism, and 'Confirm' is already this screen's word
    // for the opposite action - confirming an enrollment - so reusing it here would make the two buttons
    // interchangeable in a transcript.
    disableAction: 'Turn off two-factor authentication',
    disabling: 'Turning off two-factor authentication…',
    // IT SAYS WHAT CHANGES NEXT TIME, because 'Two-factor authentication is off' alone leaves the visitor
    // to work out whether they can still sign in. They can, with their password.
    disableSuccessMessage: 'Two-factor authentication is off. You will sign in with your password alone.',
    // THE LOCAL REFUSAL, AND IT BLAMES NOTHING. No request was sent, so nothing was rejected - saying
    // 'not accepted' here would attribute to the server a judgement it never made. R12 is the reason this
    // state exists at all: the client must require both before calling the operation.
    disableIncompleteMessage: 'Enter both your password and a code from your authenticator app.',
    // THREE LINES, BECAUSE THE SERVER REALLY DISTINGUISHES THEM - measured on the running stack
    // (T71 Phase 4): a wrong password is a 400 carrying `current-password-mismatch`, a wrong code a 401
    // carrying `mfa-invalid-code`. `confirmFailureMessage` above uses ONE line for four failures for the
    // opposite reason, and says so: there, nothing tells them apart. Collapsing these two would send a
    // visitor to re-read their authenticator app when their password was the problem. This is their own
    // account and they are authenticated, so L4's enumeration-safety is not in play.
    disablePasswordRejectedMessage: 'That is not your current password. Two-factor authentication is '
      + 'still on.',
    disableCodeRejectedMessage: 'That code was not accepted. Two-factor authentication is still on.',
    // THE UNKNOWN ARM, and it reports the one thing that is certainly true: nothing changed.
    disableFailureMessage: 'Two-factor authentication could not be turned off. Please try again.',
    /*
     * TASK 72 (R13) - REGENERATING THE RECOVERY CODES.
     *
     * The action is destructive and irreversible in a way the disable action is not: the server deletes
     * every existing code and stores only SHA-256 hashes of the new ten, so the moment the 200 is issued
     * the codes the visitor already saved stop working. MEASURED: two successive regenerations shared 0 of
     * 10 codes. So the intro says the consequence BEFORE the credentials are asked for, not after.
     */
    regenerateAction: 'Replace my recovery codes',
    regenerateHeading: 'Replace your recovery codes',
    // IT NAMES WHAT STOPS WORKING, because "regenerate" alone sounds additive. A visitor who has the old
    // ten written down needs to know that list is about to be worthless.
    regenerateIntro: 'You will get ten new codes. Every code you have now will stop working, so replace '
      + 'your saved list with the new one.',
    regeneratePasswordLabel: 'Your current password',
    regenerating: 'Replacing your recovery codes…',
    // THE ANNOUNCEMENT FOR THE NEW SET, and it is NOT `confirmSuccessMessage`. That line says "Your
    // authenticator app is set up", which is true of an enrollment and false of a regeneration - nothing
    // was set up, and the app has been set up for some time. A reused state would have announced it
    // anyway, which is what the frozen brief's D1 exists to prevent.
    regenerateSuccessMessage: 'Here are your new recovery codes. Your old codes no longer work.',
    // FIVE REJECTION LINES, one per arm, in the shape `copyOutcome` and the disable arms already use.
    regenerateIncompleteMessage: 'Enter your current password and a code from your authenticator app to '
      + 'replace your recovery codes.',
    regeneratePasswordRejectedMessage: 'That is not your current password. Your recovery codes have not '
      + 'changed.',
    regenerateCodeRejectedMessage: 'That code was not accepted. Your recovery codes have not changed.',
    /*
     * THE 404, AND IT IS NOT "TRY AGAIN". MEASURED: regenerating without a confirmed enrollment answers
     * 404 `…/problems/mfa-not-enrolled`, and only when the password was RIGHT - a wrong password answers
     * 400 first. Telling this visitor to try again would be advice that can never work: there is no
     * enrollment to mint codes against, so the sentence says what IS true and what to do instead.
     */
    regenerateNotEnrolledMessage: 'Two-factor authentication is not switched on for this account, so '
      + 'there are no recovery codes to replace. Set up an authenticator app first.',
    regenerateFailureMessage: 'Your recovery codes could not be replaced. The codes you have now still '
      + 'work.',
  },
  // TASK 74 (R24). THE REQUIREMENT COPY STATES WHAT AN API KEY NEEDS, NEVER WHY THIS VISITOR WAS REFUSED.
  // Measured 2026-12-12: the server answers the SAME 403 `api-key-not-authorized` to a USER with two-factor,
  // a USER without it, and a MERCHANT whose two-factor was turned off. Nothing tells the SPA which, so a
  // sentence naming a cause ("turn on two-factor first") would be false for at least one of them. This one
  // is true for all three. R24 asks for copy "directing the user to enrollment": that is the link.
  apiKeys: {
    heading: 'API keys',
    nameLabel: 'Key name',
    submit: 'Create API key',
    submitting: 'Creating API key…',
    nameRequired: 'Enter a name for the key.',
    // 100 is the contract's `maxLength`, and the server counts it the way `String.length` does (measured:
    // sixty two-unit emoji are refused). The screen counts the same way, so this line and the server agree.
    nameTooLong: 'Use a name of 100 characters or fewer.',
    requirementMessage: 'API keys are available to merchant accounts with two-factor authentication turned on.',
    requirementAction: 'Set up two-factor authentication',
    // No "try again": a suspended account (409) cannot succeed by retrying, and nothing here can tell it
    // from a transient failure without reading a server string, which may carry an account identifier.
    failureMessage: 'The API key could not be created.',
    // TASK 75 (R24's success clause). THE ONE-TIME FACT, WITH NO REMEDY, BECAUSE THERE IS NONE: the server
    // keeps only a hash, and `auth.yaml` says the key is "never retrievable again". The same rule as
    // `mfa.recoveryCodesWarning`.
    keyWarning: 'Save this key now. This is the only time it is shown.',
    // A verb and its object, never 'Copy to clipboard' (see `mfa.recoveryCodesCopyAction`).
    copyAction: 'Copy key',
    // Past tense, and no destination: the clipboard belongs to the operating system once the write resolves.
    copiedMessage: 'Your API key was copied.',
    // No blame and no retry; it names the alternative the warning already assumes.
    copyFailedMessage: 'Your API key was not copied. Write it down instead.',
    // NAMES WHAT IS ACKNOWLEDGED. 'I understand' would acknowledge a feeling; this can only be true if the
    // visitor has done what the warning asks.
    acknowledgeLabel: 'I have saved this API key somewhere I can get to it.',
    // 'Done', NOT 'Finish' or 'Close': the key was created when the server said 201, so nothing is being
    // completed, and the button leads back to the empty form.
    dismissAction: 'Done',
    // The key WAS created - the server said so - so this is not a failure and must not read like one
    // (`mfa.recoveryCodesMissingMessage`). It reports what happened on this screen and promises no remedy,
    // because revoking a key is not built yet.
    keyUnreadableMessage: 'Your API key was created, but it could not be shown.',
    // TASK 77 (R25). The list's accessible name, its three load states, the six labels it adds to `nameLabel`,
    // and one word per null. THE THREE NULL WORDS ARE DIFFERENT ON PURPOSE: a null `lastUsedAt`, `expiresAt`
    // and `revokedAt` mean three different things, and one shared dash would make them indistinguishable.
    listLabel: 'Your API keys',
    listLoading: 'Loading your API keys…',
    listEmpty: 'You have no API keys.',
    // Parallel to `failureMessage`: no cause, no retry advice, no server text.
    listFailure: 'Your API keys could not be loaded.',
    prefixLabel: 'Prefix',
    scopesLabel: 'Scopes',
    createdAtLabel: 'Created',
    lastUsedAtLabel: 'Last used',
    expiresAtLabel: 'Expires',
    revokedAtLabel: 'Revoked',
    neverUsed: 'Never used',
    doesNotExpire: 'Does not expire',
    active: 'Active',
    noScopes: 'No scopes',
    // TASK 79 (R26). The button names its key by name AND prefix: the server allows two keys one name, and the
    // prefix is the lookup handle that tells them apart. The confirmation says what revoking does, and that it
    // is final; Cancel comes first and takes focus.
    revokeAction: 'Revoke "{{name}}" ({{prefix}})',
    revokeConfirmMessage: 'Integrations using "{{name}}" ({{prefix}}) will stop working at once. This cannot be undone.',
    revokeCancelAction: 'Cancel',
    revokeConfirmAction: 'Revoke',
    // TASK 80 (R26). What the confirmed DELETE came to, by name and prefix. THE 404 IS NOT "ALREADY REVOKED": a
    // repeat DELETE of a revoked key is 204 (measured). The failure line says MAY: after a 5xx or a lost connection
    // the server may have revoked it, and the refreshed list beneath is the truth. No retry advice (T74).
    revokedMessage: 'The API key "{{name}}" ({{prefix}}) was revoked.',
    revokeNotFoundMessage: 'The API key "{{name}}" ({{prefix}}) could not be found.',
    revokeFailedMessage: 'The API key "{{name}}" ({{prefix}}) may not have been revoked.',
  },
  shell: {
    // Not invented either: the mirror of `signedOut.action`'s 'Sign in', so the two directions of the same
    // journey are spelled the same way. Not 'Log out' - nothing in this catalogue says 'log'.
    signOut: 'Sign out',
    // R27 (task 81): shown to ADMIN and COMPLIANCE only. The place's name, as `home.heading` is.
    admin: 'Admin',
    // R31 (task 98): shown to MERCHANT only. The place's name.
    invoices: 'Invoices',
    // 2026-12-24 (owner): the signed-in screens every role may open had no link at all - each was reachable
    // only by typing its address. Each is the place's name. No sessions link: that path has no screen yet.
    home: 'Home',
    notifications: 'Notifications',
    // 'Settings', not 'Account': the chrome names no identity-shaped word (T42 AC10's list includes 'account').
    account: 'Settings',
    mfa: 'Two-step sign-in',
    apiKeys: 'API keys',
    // 2026-12-24 (owner): the way to the sessions screen, beside the one-tab sign-out.
    sessions: 'Sign out everywhere',
    // 2026-12-24 (owner). Not "merchant": the chrome names no role to a visitor who lacks it (T42 AC10).
    merchantAccess: 'Start selling',
  },
  // 2026-12-24 (owner): merchant access on request, on the home screen. Approval needs two-step sign-in (D-031),
  // so the requirement is stated before the visitor asks, and the role arrives only with a new sign-in.
  merchantAccess: {
    heading: 'Merchant access',
    held: 'This account has merchant access.',
    intro: 'Merchant access lets you create invoices and API keys. An administrator reviews each request.',
    requirement: 'Set up two-step sign-in first: an administrator cannot grant merchant access without it.',
    action: 'Request merchant access',
    sending: 'Sending your request…',
    pending: 'Your request for merchant access is waiting for an administrator.',
    approved: 'Your request was approved. Sign out and sign in again to start using merchant features.',
    declined: 'Your last request was declined. You can ask again.',
    alreadyMerchant: 'You already have merchant access. Sign out and sign in again to use it.',
    failed: 'Your request could not be sent. Try again.',
    loadFailed: 'Your merchant access request could not be loaded.',
  },
  // 2026-12-24 (owner): the admin's list of pending requests. Approve is the MERCHANT grant (409 without two-step).
  merchantRequests: {
    heading: 'Merchant requests',
    // The admin screen's way in.
    link: 'Merchant requests',
    intro: 'Requests for merchant access, oldest first.',
    listLabel: 'Pending merchant requests',
    loading: 'Loading requests…',
    empty: 'No requests are waiting.',
    loadFailed: 'The requests could not be loaded.',
    entry: '{{email}}, asked',
    approveAction: 'Approve {{email}}',
    declineAction: 'Decline {{email}}',
    working: 'Saving the decision…',
    approved: 'Merchant access granted to {{email}}. They need to sign in again to use it.',
    declined: 'The request from {{email}} was declined.',
    needsTwoStep: '{{email}} must set up two-step sign-in before merchant access can be granted.',
    gone: 'The request from {{email}} was already decided.',
    failed: 'The decision for {{email}} could not be saved. Try again.',
  },
  // 2026-12-26 (owner): releasing a held payment. No override: a release is the server's decision on a fresh
  // screening or a fresh chain check, never this screen's.
  heldPayments: {
    heading: 'Held payments',
    link: 'Held payments',
    intro: 'Payments that are held, oldest first. Screen a payment again or check its transaction on the chain again; a payment is released only if that check passes. Close a hold for good with a reason.',
    introReadOnly: 'Payments that are held, oldest first. Only a compliance officer can decide them.',
    listLabel: 'Held payments',
    loading: 'Loading held payments…',
    empty: 'No payments are held.',
    loadFailed: 'The held payments could not be loaded.',
    screeningEntry: 'Blocked by screening: {{amount}} base units on {{chain}}, transaction {{txHash}}, held',
    reorgEntry: 'Transaction {{txHash}} on {{chain}} ({{amount}} base units) was reorganised after its receipt, held',
    reason: 'Reason given: {{reason}}',
    rescreenAction: 'Screen {{txHash}} again',
    reverifyAction: 'Check {{txHash}} on the chain again',
    closeAction: 'Close the hold on {{txHash}} for good',
    reasonLabel: 'Why the hold on {{txHash}} is closed for good',
    closeSubmit: 'Close the hold',
    closeCancel: 'Keep it open',
    working: 'Asking for a decision…',
    released: 'The payment in {{txHash}} is released.',
    closed: 'The hold on {{txHash}} is closed for good.',
    stillHeld: 'The payment in {{txHash}} is still held.',
    becauseScreening: 'Screening did not pass again.',
    becauseNotFound: 'The transaction was not found on the chain.',
    becauseFactsHeld: 'The chain providers did not agree on the transaction.',
    becauseNotFinal: 'The transaction is not final yet. Try again later.',
    becauseFactsDiffer: 'The transaction on the chain does not match this payment.',
    becauseUnknownToken: 'The token is not one this service accepts.',
    gone: 'The hold on {{txHash}} was already decided.',
    wrongAction: 'That check does not apply to the hold on {{txHash}}.',
    unavailable: 'No decision could be made for {{txHash}} right now; it is still held. Try again.',
    failed: 'The decision for {{txHash}} could not be made. Try again.',
    needsReason: 'Give a reason before closing the hold on {{txHash}}.',
  },
  // 2026-12-24 (owner). D-032 ends every browser sign-in, this one included. A token already issued elsewhere
  // lasts until it expires (600 s, measured), so other devices are promised 'within ten minutes', not 'now'.
  sessions: {
    heading: 'Sign out everywhere',
    explanation: 'This signs you out in every browser and on every device, including this one. Other devices are signed out within ten minutes.',
    action: 'Sign out everywhere',
    working: 'Signing you out everywhere…',
    failed: 'You could not be signed out everywhere. Try again.',
  },
  // The admin area (task 81). The line names what is coming without promising a date, as `home.explanation`
  // does, and does not repeat the heading's word.
  admin: {
    heading: 'Administration',
    explanation: 'Account and role tools will appear here.',
    // T82: account lookup by UUID. Every outcome line names the UUID looked up, except validation.
    // 2026-12-24 (owner): the lookup takes an email too.
    enterAccountId: 'Enter an account ID or an email address.',
    lookupAction: 'Look up',
    lookupSubmitting: 'Looking up…',
    accountUuidLabel: 'Account ID',
    lookupLabel: 'Account ID or email',
    emailLabel: 'Email',
    emailVerifiedLabel: 'Email verified',
    statusLabel: 'Status',
    createdAtLabel: 'Created',
    // T88 (frozen D4). The effective-roles row on the ADMIN lookup. Role NAMES are the server's and are never keys.
    rolesLabel: 'Roles',
    rolesNone: 'None',
    rolesLoading: 'Loading…',
    rolesFailed: 'Could not be loaded',
    emailVerified: 'Verified',
    emailNotVerified: 'Not verified',
    statusPendingVerification: 'Pending verification',
    statusActive: 'Active',
    statusLocked: 'Locked',
    statusSuspended: 'Suspended',
    statusDeleted: 'Deleted',
    statusUnknown: 'Unknown',
    accountFoundMessage: 'Showing account {{accountUuid}}.',
    accountNotFoundMessage: 'Account {{accountUuid}} was not found.',
    accountForbiddenMessage: 'You are not allowed to look up account {{accountUuid}}.',
    accountLookupFailedMessage: 'Could not look up account {{accountUuid}}.',
    // T83 (frozen D7). 409 is ALREADY DELETED and nothing else (`Account.markDeleted`, measured). The failure line
    // says MAY: after a 5xx or a lost connection the account may have been deleted (T80's reasoning).
    deleteAction: 'Delete this account',
    deleteConfirmMessage: 'Account {{accountUuid}} will be deleted. This cannot be undone.',
    deleteCancelAction: 'Cancel',
    deleteConfirmAction: 'Delete',
    deleteSubmitting: 'Deleting…',
    deletedMessage: 'Account {{accountUuid}} was deleted.',
    deleteNotFoundMessage: 'No account was found with ID {{accountUuid}}.',
    deleteForbiddenMessage: 'You do not have access to delete account {{accountUuid}}.',
    deleteAlreadyDeletedMessage: 'Account {{accountUuid}} is already deleted.',
    deleteFailedMessage: 'Account {{accountUuid}} may not have been deleted.',
    // T84 (frozen D6). Activation marks the email verified although its holder never confirmed it, so the step says
    // so. 409 means NOT PENDING, whichever of four states the account is in (measured), never "already active".
    activateAction: 'Activate this account',
    activateConfirmMessage: 'Account {{accountUuid}} will be activated and its email marked verified, without the account holder confirming it.',
    activateCancelAction: 'Cancel',
    activateConfirmAction: 'Activate',
    activateSubmitting: 'Activating…',
    activatedMessage: 'Account {{accountUuid}} was activated.',
    activateNotFoundMessage: 'No account was found with ID {{accountUuid}}.',
    activateForbiddenMessage: 'You do not have access to activate account {{accountUuid}}.',
    activateNoLongerPendingMessage: 'Account {{accountUuid}} is no longer waiting for verification.',
    activateFailedMessage: 'Account {{accountUuid}} may not have been activated.',
    // T85 (frozen D4). Shared by ADMIN's lookup and COMPLIANCE's ID form; every line names the ID and nothing from the
    // reply. Key NAMES carry no state word: the COMPLIANCE module names them, and no D-033 row may cover it.
    suspendAction: 'Suspend this account',
    suspendConfirmMessage: 'Account {{accountUuid}} will be suspended until it is reinstated.',
    suspendCancelAction: 'Cancel',
    suspendConfirmAction: 'Suspend',
    suspendSubmitting: 'Suspending…',
    suspendSucceededMessage: 'Account {{accountUuid}} was suspended.',
    suspendNotFoundMessage: 'No account was found with ID {{accountUuid}}.',
    suspendForbiddenMessage: 'You do not have access to suspend account {{accountUuid}}.',
    suspendConflictMessage: 'Account {{accountUuid}} could not be suspended in its current state.',
    suspendFailedMessage: 'Account {{accountUuid}} may not have been suspended.',
    // T89 (frozen D5). Assigning a role. The 204 is idempotent (measured), so success says what IS, not what changed.
    assignRoleLabel: 'Role name',
    assignRoleAction: 'Assign role',
    assignRoleConfirmMessage: 'Account {{accountUuid}} will hold the role {{roleName}}.',
    assignRoleCancelAction: 'Cancel',
    assignRoleConfirmAction: 'Assign',
    assignRoleSubmitting: 'Assigning the role…',
    assignRoleSucceededMessage: 'Account {{accountUuid}} holds the role {{roleName}}.',
    assignRoleNotFoundMessage: 'There is no role named {{roleName}}.',
    assignRoleForbiddenMessage: 'You do not have access to assign roles to account {{accountUuid}}.',
    assignRoleConflictMessage: 'The role {{roleName}} needs an authenticator app set up on account {{accountUuid}} first.',
    assignRoleFailedMessage: 'Account {{accountUuid}} may not hold the role {{roleName}}.',
    assignRoleNameRefused: 'Enter a role name the server can take.',
    // T90 (frozen D4). Removing a DIRECT role: one held through a template stays after the same 204 (measured).
    removeRoleAction: 'Remove role',
    removeRoleConfirmMessage: 'Account {{accountUuid}} will no longer hold the role {{roleName}} directly. A role held through a template stays.',
    removeRoleCancelAction: 'Cancel',
    removeRoleConfirmAction: 'Remove',
    removeRoleSubmitting: 'Removing the role…',
    removeRoleSucceededMessage: 'Account {{accountUuid}} no longer holds the role {{roleName}} directly.',
    removeRoleNotFoundMessage: 'There is no role named {{roleName}}.',
    removeRoleForbiddenMessage: 'You do not have access to remove roles from account {{accountUuid}}.',
    removeRoleFailedMessage: 'Account {{accountUuid}} may still hold the role {{roleName}} directly.',
    // T91 (frozen D3, D4). Assigning a role template. The 204 is idempotent; the 409 is atomic (both measured).
    assignTemplateLabel: 'Template name',
    assignTemplateAction: 'Assign template',
    assignTemplateConfirmMessage: 'Account {{accountUuid}} will hold the roles of template {{templateName}}.',
    assignTemplateCancelAction: 'Cancel',
    assignTemplateConfirmAction: 'Assign',
    assignTemplateSubmitting: 'Assigning the template…',
    assignTemplateSucceededMessage: 'Account {{accountUuid}} holds the roles of template {{templateName}}.',
    assignTemplateNotFoundMessage: 'There is no template named {{templateName}}.',
    assignTemplateForbiddenMessage: 'You do not have access to assign templates to account {{accountUuid}}.',
    assignTemplateConflictMessage: 'A role in template {{templateName}} needs an authenticator app set up on account {{accountUuid}} first. Nothing was assigned.',
    assignTemplateFailedMessage: 'Account {{accountUuid}} may not hold the roles of template {{templateName}}.',
    assignTemplateNameRefused: 'Enter a template name the server can take.',
    // T92 (frozen D4). Removing a role template: a role also held directly or through another template stays (measured).
    removeTemplateAction: 'Remove template',
    removeTemplateConfirmMessage: 'Account {{accountUuid}} will no longer hold template {{templateName}}. A role it also holds directly or through another template stays.',
    removeTemplateCancelAction: 'Cancel',
    removeTemplateConfirmAction: 'Remove',
    removeTemplateSubmitting: 'Removing the template…',
    removeTemplateSucceededMessage: 'Account {{accountUuid}} no longer holds template {{templateName}}.',
    removeTemplateNotFoundMessage: 'There is no template named {{templateName}}.',
    removeTemplateForbiddenMessage: 'You do not have access to remove templates from account {{accountUuid}}.',
    removeTemplateFailedMessage: 'Account {{accountUuid}} may still hold template {{templateName}}.',
    // T93 (frozen D5, amended at Phase 5). Creating a role. "Cannot be undone" holds while no endpoint removes a role
    // (measured 2026-12-14: auth.yaml has no /admin/roles/{name} path); revise it if one is added. Not "deleted":
    // that is an account state's word, and the account-state scan refuses it in any string.
    createRoleIntro: 'Create a role that accounts can then be given.',
    createRoleNameLabel: 'New role name',
    createRoleDescriptionLabel: 'Description (optional)',
    createRoleAction: 'Create role',
    createRoleConfirmMessage: 'Create the role {{roleName}}? This cannot be undone.',
    createRoleCancelAction: 'Cancel',
    createRoleConfirmAction: 'Create',
    createRoleSubmitting: 'Creating the role…',
    createRoleSucceededMessage: 'Role {{roleName}} was created.',
    createRoleConflictMessage: 'A role named {{roleName}} already exists.',
    createRoleForbiddenMessage: 'You do not have access to create roles.',
    createRoleFailedMessage: 'Role {{roleName}} may not have been created.',
    createRoleNameRefused: 'Enter a role name the server can take.',
    createRoleDescriptionRefused: 'Enter a description of at most 255 characters.',
    // T95 - createRoleTemplate (R27). Labels differ from T93's: both forms share the screen (D8). "Not found", never
    // "no longer exists": no endpoint removes a role, so a 404 means the list and the server disagree (D6).
    createTemplateIntro: 'Create a template: a named set of roles that can be given to an account in one step.',
    createTemplateNameLabel: 'New template name',
    createTemplateDescriptionLabel: 'Template description (optional)',
    createTemplateRolesIntro: 'Roles in the template:',
    createTemplateRolesWaiting: 'A template can be made once the roles have loaded.',
    createTemplateRolesNone: 'There are no roles to put in a template.',
    createTemplateAction: 'Create template',
    createTemplateConfirmMessage: 'Create the template {{templateName}} with the roles below? It cannot be changed or removed.',
    createTemplateRolesListLabel: 'Roles the template will hold',
    createTemplateCancelAction: 'Cancel',
    createTemplateConfirmAction: 'Create',
    createTemplateSubmitting: 'Creating the template…',
    createTemplateSucceededMessage: 'Template {{templateName}} was created.',
    createTemplateConflictMessage: 'A template named {{templateName}} already exists.',
    createTemplateNotFoundMessage: 'Template {{templateName}} was not created: a chosen role was not found. The roles are being read again.',
    createTemplateForbiddenMessage: 'You do not have access to create templates.',
    createTemplateFailedMessage: 'Template {{templateName}} may not have been created.',
    createTemplateNameRefused: 'Enter a template name the server can take.',
    createTemplateDescriptionRefused: 'Enter a template description of at most 255 characters.',
    createTemplateRolesRefused: 'Choose at least one role.',
    // T96 - listRoleTemplates (R27). "All templates", as T94's "All roles": a plain "Templates" would read as the
    // shown account's.
    templateListLabel: 'All templates',
    templateListNameLabel: 'Name',
    templateListDescriptionLabel: 'Description',
    templateListRolesLabel: 'Roles',
    templateListLoading: 'Loading templates…',
    templateListFailed: 'The templates could not be loaded.',
    templateListEmpty: 'No templates.',
    // T97 - listAuditEvents (R27), ADMIN and COMPLIANCE. An event's type is the server's, shown as sent (D4); none of
    // these words names an account state (L4, D8).
    auditIntro: 'Audit events, newest first.',
    auditFilterLabel: 'Filter by account ID',
    auditFilterAction: 'Show events',
    auditFilterRefused: 'Enter a full account ID, or leave the field blank to see every account.',
    auditFilterApplied: 'Showing events for account {{accountUuid}}.',
    auditListLabel: 'Audit events',
    auditWhenLabel: 'When',
    auditEventLabel: 'Event',
    auditOutcomeLabel: 'Outcome',
    auditOutcomeSucceeded: 'Succeeded',
    auditOutcomeFailed: 'Failed',
    auditAccountLabel: 'Account',
    auditActorLabel: 'Actor',
    auditNameLabel: 'Name',
    auditLoading: 'Loading events…',
    auditFailed: 'The events could not be loaded.',
    auditEmpty: 'No events.',
    auditPage: 'Page {{page}} of {{pages}}',
    auditNewerAction: 'Newer events',
    auditOlderAction: 'Older events',
    // T94 (frozen D4, D7). Every role. "All roles", not "Roles": that is the shown account's row (T88).
    roleListLabel: 'All roles',
    roleListNameLabel: 'Name',
    roleListDescriptionLabel: 'Description',
    roleListLoading: 'Loading roles…',
    roleListFailed: 'The roles could not be loaded.',
    roleListEmpty: 'No roles.',
    roleNamePadded: '“{{roleName}}” (with spaces before or after it)',
    // T86 (frozen D6). Reinstate, shared by both surfaces except the 409: ADMIN's names the state it saw
    // (`reinstateAlreadyLiftedMessage`: its key NAME carries no state word, T29's key scan), COMPLIANCE's names none (`reinstateConflictMessage`). The success line
    // says nothing of what the account became (ACTIVE, or PENDING_VERIFICATION if never verified).
    reinstateAction: 'Reinstate this account',
    reinstateConfirmMessage: 'Account {{accountUuid}} will be reinstated.',
    reinstateCancelAction: 'Cancel',
    reinstateConfirmAction: 'Reinstate',
    reinstateSubmitting: 'Reinstating…',
    reinstateSucceededMessage: 'Account {{accountUuid}} was reinstated.',
    reinstateNotFoundMessage: 'No account was found with ID {{accountUuid}}.',
    reinstateForbiddenMessage: 'You do not have access to reinstate account {{accountUuid}}.',
    reinstateAlreadyLiftedMessage: 'Account {{accountUuid}} is no longer suspended.',
    reinstateConflictMessage: 'Account {{accountUuid}} could not be reinstated in its current state.',
    reinstateFailedMessage: 'Account {{accountUuid}} may not have been reinstated.',
    // T87 (frozen D3). Unlock, shared by both surfaces. The server answers 200 whether or not the account was locked
    // (measured), so no line says "was unlocked": each names the OPERATION, true whatever the account's state.
    unlockAction: 'Unlock this account',
    unlockConfirmMessage: 'Any lockout on account {{accountUuid}} will be cleared.',
    unlockCancelAction: 'Cancel',
    unlockConfirmAction: 'Unlock',
    unlockSubmitting: 'Clearing lockout…',
    unlockSucceededMessage: 'Any lockout on account {{accountUuid}} has been cleared.',
    unlockNotFoundMessage: 'No account was found with ID {{accountUuid}}.',
    unlockForbiddenMessage: 'You do not have access to unlock account {{accountUuid}}.',
    unlockConflictMessage: 'Account {{accountUuid}} could not be unlocked in its current state.',
    unlockFailedMessage: 'Any lockout on account {{accountUuid}} may not have been cleared.',
    complianceIdLabel: 'Account ID',
    complianceExplanation: 'Enter the ID of the account to act on.',
  },
  // A merchant's invoices (task 98, R31). State words follow the contract's six states; HELD is "On hold" and no
  // word here says "pending" (L8).
  invoices: {
    heading: 'Invoices',
    listLabel: 'Your invoices',
    referenceLabel: 'Reference',
    referenceNone: 'None',
    stateLabel: 'State',
    amountLabel: 'Amount',
    tokenLabel: 'Token',
    chainLabel: 'Chain',
    createdLabel: 'Created',
    stateOpen: 'Open',
    statePaid: 'Paid',
    stateUnderpaid: 'Underpaid',
    stateOverpaid: 'Overpaid',
    stateExpired: 'Expired',
    stateHeld: 'On hold',
    loading: 'Loading invoices…',
    failed: 'The invoices could not be loaded.',
    empty: 'No invoices yet.',
    // Each row's link to its detail (task 103); its row gives it context (WCAG 2.4.4).
    viewLabel: 'View invoice',
  },
  // The create form on the invoices screen (task 104, R31, L6). Refusals are the form's own words; no server text is
  // ever shown. No heading: the screen has one, and Heading renders the only <h1> (no sub-headings exist).
  invoiceCreate: {
    chainLegend: 'Chain',
    chainEthereum: 'Ethereum',
    chainTron: 'Tron',
    tokenLabel: 'Token contract address',
    decimalsLabel: 'Token decimals',
    amountLabel: 'Amount',
    payToLabel: 'Pay to address',
    referenceLabel: 'Reference (optional)',
    submit: 'Create invoice',
    creating: 'Creating the invoice…',
    notCreated: 'The invoice was not created. Check the details and try again.',
    chainRequired: 'Choose a chain.',
    tokenRequired: 'Enter the token contract address.',
    decimalsInvalid: "Enter the token's decimals, a whole number from 0 to 255.",
    amountInvalid: 'Enter an amount above zero, with no more decimal places than the token has.',
    payToRequired: 'Enter the address to be paid.',
    referenceTooLong: 'Use 140 characters or fewer.',
  },
  // The transaction export on the invoices screen (task 129, R36). The file is the server's CSV, unchanged.
  export: {
    note:
      'Saves your attested transactions, finalized on these days (UTC), as a CSV file. Amounts in the file are whole '
      + 'token base units; the tokenDecimals column says how many decimal places each one has.',
    fromLabel: 'Export from (UTC day, YYYY-MM-DD)',
    toLabel: 'Export to (UTC day, YYYY-MM-DD)',
    submit: 'Export transactions',
    preparing: 'Preparing the export…',
    saved: 'The export was saved.',
    failed: 'The export was not saved. Try again.',
    dayInvalid: 'Enter a real date as YYYY-MM-DD.',
    orderInvalid: 'Enter a date that is not before the first one.',
  },
  // One invoice (task 100, R31). Field labels the list shares are read from `invoices`; these are the detail's own.
  invoice: {
    heading: 'Invoice',
    payToLabel: 'Pay to',
    expiresLabel: 'Expires',
    paidLabel: 'Paid',
    shortByLabel: 'Short by',
    overByLabel: 'Over by',
    loading: 'Loading the invoice…',
    failed: 'The invoice could not be loaded.',
    notFound: 'No invoice was found.',
    paymentsFailed: 'The payments could not be loaded.',
    // Task 105: the payments section.
    paymentsLabel: 'Payments',
    paymentStateLabel: 'Status',
    paymentStepsLabel: 'Verification steps',
    // Task 106: a payment set back by a chain reorganisation. It names no earlier state (the payment carries none).
    movedBackLabel: 'Moved back by a chain reorganisation',
    // Task 110: announced when a refresh finds a payment's status changed (OQ-T110-2 a).
    paymentStatusChanged: 'Payment status: {{status}}',
    // Task 121 (R55, OQ-T121-1 a): the server flagged the sender as resembling an earlier one. It names no address and
    // claims no fraud: only what the flag means (crypto R17). 2026-12-24 (owner): reworded from "seen before for this
    // invoice" when R17 was amended to compare with earlier payers of the same pay-to address.
    addressPoisoningWarning:
      "Warning: the sender's address closely resembles a different address that has paid this pay-to address before. Check it before "
      + 'relying on this payment.',
    // Task 119 (R39): a payment's confirmation count, before finality (OQ-T119-1 a).
    confirmationsLabel: 'Confirmations',
    // Task 114: an attested payment's link to its signed receipt.
    viewReceipt: 'View receipt',
  },
  // Task 114 (R34): the signed receipt. Every signed field, labelled, in the signed order (OQ-T114-1 a).
  receipt: {
    heading: 'Receipt',
    loading: 'Loading the receipt…',
    failed: 'The receipt could not be loaded.',
    notFound: 'No receipt was found.',
    receiptUuidLabel: 'Receipt ID',
    invoiceUuidLabel: 'Invoice ID',
    paymentUuidLabel: 'Payment ID',
    merchantAccountUuidLabel: 'Merchant account ID',
    chainLabel: 'Chain',
    txHashLabel: 'Transaction hash',
    tokenLabel: 'Token contract',
    tokenDecimalsLabel: 'Token decimals',
    amountLabel: 'Amount',
    amountBaseUnitsLabel: 'Amount in base units',
    payToLabel: 'Paid to',
    fromLabel: 'Paid from',
    finalizedAtLabel: 'Finalized',
    signatureLabel: 'Signature',
    kmsKeyIdLabel: 'Signing key',
    signedAtLabel: 'Signed',
    // Task 115 (R34): the payment's status beside its receipt, and the line when it cannot be known.
    paymentStatus: 'Payment status: {{status}}',
    statusFailed: 'The payment status could not be loaded.',
  },
  // TASK 123 (R35) - the account's in-app notifications, from `GET /notifications/unread` and the live stream.
  notifications: {
    heading: 'Notifications',
    listLabel: 'Unread notifications',
    loading: 'Loading your notifications…',
    empty: 'You have no unread notifications.',
    failed: 'Your notifications could not be loaded.',
    reconnecting: 'Reconnecting…',
  },
  // A payment's verification state (task 105, R32, L8). Step names on the forward path; the status line uses the same
  // words except FINALIZED, whose receipt is still to come (agents.md:75), and HELD, which is never "pending".
  paymentState: {
    created: 'Created',
    watching: 'Watching',
    seen: 'Seen',
    confirming: 'Confirming',
    finalized: 'Finalized',
    attested: 'Attested',
    finalizedStatus: 'Finalized, receipt pending',
    held: 'On hold',
    // Task 111 (R56): held before attestation; neutral, naming no reason.
    heldNoReceipt: 'On hold, no receipt issued',
  },
} as const;
