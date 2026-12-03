import { forwardRef } from 'react';
import { type QrMatrix } from '../../features/mfa/qr/encodeQr';

/** ISO/IEC 18004 9.1: a 4-module light border, without which a scanner may not find the symbol. */
export const QUIET_ZONE_MODULES = 4;

/**
 * A QR symbol, rendered as an inline SVG.
 *
 * **WHY THIS IS A PRIMITIVE AND NOT A COMPONENT IN `features/mfa/`.** This layer is "the only place in this
 * bundle that renders an HTML element", and `screensRenderThroughDesignSystemPrimitivesOnly` enforces it.
 * The first draft of T66 put the `<svg>` in `features/mfa/qr/QrCode.tsx` and that suite failed it by name -
 * correctly. `index.ts` had already predicted this task would be the first to need a new primitive ("MFA
 * enrollment, R11-R13, is the likely first"), and this is that primitive, installed with a real consumer.
 *
 * **IT OBEYS THE THREE RULES.** No `className` or `style` prop (rule 1): the sizing lives here. `role="img"`
 * is set inside (rule 2), because an ARIA contract a consumer can override is not a contract. The accessible
 * NAME is a prop, because rule 3 reserves every user-facing word for the catalogue through the screen's
 * `t()` - the same reason `ActionButton` takes `aria-disabled` but not `type`.
 *
 * **SVG, NEVER `<canvas>`.** jsdom implements no canvas, so a canvas symbol would put every module inside a
 * bitmap no test could read. In SVG the modules stay in the DOM, which is what lets
 * `enrollmentBeginShowsProvisioningUriAndQr` decode the RENDERED output and compare it to the URI instead of
 * trusting the encoder.
 *
 * **TWO ELEMENTS, AND THAT IS A SIZED EXCEPTION RATHER THAN A RELAXED RULE.** Primitives render exactly one
 * element; `ELEMENT_COUNT_EXCEPTIONS` names the few that do not, and its size is pinned so a fourth row is a
 * deliberate edit. This is that fourth row, for a structural reason and not a convenience: **an SVG canvas
 * cannot draw anything without a child shape.** It is the same logic the field pair was admitted on - a
 * control's label is part of the control; here, a shape is part of its canvas.
 *
 * **`bg-white text-black`, FIXED AGAINST THE THEME, AND THAT IS FUNCTIONAL RATHER THAN DECORATIVE.** The
 * first draft used `bg-white` with `fill="currentColor"`, which inherits the surrounding text colour - so
 * under the dark theme the modules would have rendered LIGHT on white and the code would not have scanned at
 * all. A QR's contrast is part of whether it works, so both ends of it are pinned here and neither follows
 * the palette. This is the one primitive whose colours are deliberately not tokens.
 *
 * **ONE `<path>`, AND THE GEOMETRY IS THE ASSERTION.** Every dark module contributes `M{x} {y}h1v1h-1z`, so
 * the suite parses `d` back into a matrix. A convenience attribute holding the rows would have been easier
 * to read and worth nothing: it could be right while the drawn path was wrong, which is the same vacuity as
 * asserting that text is non-empty. Reading `d` means the test sees what a scanner would see.
 */
export const QrSymbol = forwardRef<SVGSVGElement, { matrix: QrMatrix; label: string }>(
  function QrSymbol({ matrix, label }, ref) {
    const { modules } = matrix;
    const span = modules.length + QUIET_ZONE_MODULES * 2;
    const path = modules
      .flatMap((row, r) => row.map((dark, c) => (dark
        ? `M${c + QUIET_ZONE_MODULES} ${r + QUIET_ZONE_MODULES}h1v1h-1z`
        : '')))
      .join('');
    return (
      <svg
        ref={ref}
        role="img"
        aria-label={label}
        viewBox={`0 0 ${span} ${span}`}
        className="mx-auto block h-auto w-64 max-w-full bg-white text-black"
        shapeRendering="crispEdges"
        data-qr-version={matrix.version}
        data-qr-quiet-zone={QUIET_ZONE_MODULES}
      >
        <path d={path} fill="currentColor" />
      </svg>
    );
  },
)
