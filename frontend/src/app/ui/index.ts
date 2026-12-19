/**
 * The design system's primitive layer — **the only place in this bundle that renders an HTML element.**
 *
 * Task 173 installed the design system O2 resolved on 2026-10-10 (Tailwind CSS plus unstyled accessible
 * primitives) after 27 units had shipped against an unstyled tree. These components are that layer, and
 * they are OURS rather than a vendor's: O2 says "headless/unstyled components (e.g. Radix UI)", and `e.g.` is
 * an example. This paragraph used to say that no screen renders a dialog, dropdown, popover, menu, tooltip,
 * tab set, FORM FIELD or table, so installing such a library would ship unused code. **TASK 43 BUILT THE
 * FORM FIELDS**, and the clause is corrected rather than deleted because the conclusion survives and the
 * reason narrowed: a text field is the one item on that list a library is NOT needed for. Its accessibility
 * is a `<label for>` and an `id` - which `EmailField` and `PasswordField` set inside themselves - and not
 * the focus management, keyboard choreography and ARIA bookkeeping a dialog or a combobox needs. Nothing in
 * this application renders any of the remaining seven. The first screen that needs one (MFA enrollment,
 * R11-R13, is the likely first) should install it with a real consumer, and should start by reading this
 * paragraph.
 *
 * **TASK 66 WAS THAT SCREEN, AND THE PREDICTION HELD** - though not for an item on the list of seven. MFA
 * enrollment needed a QR symbol, so `QrSymbol` is here rather than in `features/mfa/`, installed with a
 * real consumer exactly as the paragraph above asks. T66's first draft put the `<svg>` in the feature
 * folder and `screensRenderThroughDesignSystemPrimitivesOnly` rejected it by name, which is the half of
 * this layer's contract that a type cannot hold. Still none of the seven is rendered anywhere.
 *
 * **TASK 67 IS THE SAME SCREEN ASKING AGAIN, AND THIS TIME FOR AN ITEM FROM THE LIST.** R11's second clause
 * requires a live code to confirm the enrollment T66 begins, so `TotpCodeField` is here - a FORM FIELD,
 * which is the one entry on the list of seven this header says a library is not needed for, "because its
 * accessibility is a `<label for>` and an `id`". So the prediction has now been met twice by one screen,
 * once outside the list and once inside it, and the conclusion is unchanged: nothing in this application
 * renders a dialog, dropdown, popover, menu, tooltip, tab set or table, and the sized two-element
 * exception in the design-system suite grows from four rows to five rather than being loosened.
 *
 * THREE RULES HOLD THE LAYER TOGETHER, and each is enforced by a type rather than by a convention:
 *
 *   1. **No primitive accepts `className` or `style`.** Not optional, not ignored - absent from the type. A
 *      screen that tried to style around the layer fails `tsc`, which is a stronger instrument than any scan.
 *   2. **No primitive accepts the attribute that is its own contract.** `role`, `aria-live`, `tabIndex`,
 *      `type="button"` and the heading level are set inside. An ARIA contract a consumer can override is not
 *      a contract. **TASK 43 ADDED FIVE MORE**, all of them inside: `type="email"`, `type="password"`,
 *      `type="submit"`, the `htmlFor`/`id` pair that associates a label with its control, and `noValidate`.
 *      The field pair is the reason a primitive may render TWO elements for the first time - a control's
 *      label is part of the control, and handing the ids to a screen would hand it the association. The
 *      design-system suite carries that as a named, SIZED exception (three rows), not as a relaxed rule.
 *      What a consumer may still pass is a STATE it computes: `ActionButton`'s `aria-disabled` and
 *      `PasswordField`'s `aria-invalid` are props for the same reason `type` is not.
 *   3. **No primitive carries user-facing copy.** Every word still comes from the catalogue through `t()`,
 *      which the consuming screen calls (L11, agents.md line 97).
 *
 * `screensRenderThroughDesignSystemPrimitivesOnly` is what holds the other half: that no screen reaches past
 * this layer to an element of its own.
 *
 * TASK 68 IS THE SAME SCREEN AGAIN, AND THIS TIME THE ANSWER ARRIVES. `RecoveryCodeList` is the
 * sixteenth, and the first primitive whose justification is what a screen reader SAYS rather than what
 * this layer's rule forbids: ten `Text` elements are ten `<p>` elements, which announce as ten
 * unrelated paragraphs, so a visitor who cannot see the screen cannot tell how many codes there are or
 * when the set ends. Nothing in this layer rendered a list before, which is why one had to be added
 * rather than assembled. *
 * **TASK 70 IS THE SAME SCREEN A FOURTH TIME, AND IT IS THE FIRST PRIMITIVE WHOSE CASE IS GRAMMATICAL.**
 * R11's last clause says to show the codes "with an explicit acknowledgement", and *explicit* is what
 * decides the shape: an acknowledgement is a STATE the visitor can see and withdraw, not an action they
 * fire once. `Checkbox` is the seventeenth, the fourth labelled control, and the first primitive to NEST its
 * control inside its label - because a checkbox's label belongs beside its box, and a fragment in a flex
 * column would have stacked a 24px square above a sentence. Its own header argues both. The conclusion
 * about the seven components above is unchanged a fourth time: nothing in this application renders a
 * dialog, dropdown, popover, menu, tooltip, tab set or table.
 *
 * **TASK 75: `KeyText`, the nineteenth, for a single secret token.** `Text` is proportional and a screen may
 * not pass `className`; `RecoveryCodeList` is a list of many. The measured reason it must be monospace is in
 * its own header.
 *
 * **TASK 77: `EntryList`, `FieldList`, `FieldListItem` and `Timestamp`, the twentieth to twenty-third**, for
 * the API-key list (R25): a labelled list of records, each a description list, with dates in `<time>`. Still
 * no table: a key's seven fields are a record, not a row in a grid the visitor compares across.
 */
export { ActionButton } from './ActionButton';
export { Banner } from './Banner';
export { Checkbox } from './Checkbox';
export { ChoiceGroup } from './ChoiceGroup';
export { ChoiceOption } from './ChoiceOption';
export { EmailField } from './EmailField';
export { EntryList } from './EntryList';
export { FieldList } from './FieldList';
export { FieldListItem } from './FieldListItem';
export { FocusHolder } from './FocusHolder';
export { Form } from './Form';
export { Heading } from './Heading';
export { KeyText } from './KeyText';
export { PasswordField } from './PasswordField';
export { QrSymbol, QUIET_ZONE_MODULES } from './QrSymbol';
export { RecoveryCodeList } from './RecoveryCodeList';
export { Screen } from './Screen';
export { StatusRegion } from './StatusRegion';
export { StepList } from './StepList';
export { SubmitButton } from './SubmitButton';
export { Surface } from './Surface';
export { Text } from './Text';
export { TextField } from './TextField';
export { TextLink } from './TextLink';
export { Timestamp } from './Timestamp';
export { TotpCodeField } from './TotpCodeField';
