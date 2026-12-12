import { forwardRef } from 'react';

/**
 * A point in time: `<time dateTime>` holding the server's string EXACTLY, and readable text in the visitor's
 * language and time zone (task 77). No date library (L13): `Intl.DateTimeFormat` is built in.
 *
 * **IT NEVER THROWS, AND THAT WAS MEASURED.** `Intl.DateTimeFormat#format` throws `RangeError` on an Invalid
 * Date (T77 frozen §0), and a throw during render takes down the whole screen, create form included. A value
 * that does not parse is shown AS GIVEN (D2): it is the server's data, and hiding it would be a guess.
 *
 * `dateTime` is set inside from `value`; a caller cannot pass a different one (rule 2).
 */
export const Timestamp = forwardRef<HTMLTimeElement, { value: string; locale: string }>(
  function Timestamp({ value, locale }, ref) {
    const date = new Date(value);
    const shown = Number.isNaN(date.getTime())
      ? value
      : new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
    // `tabular-nums`: every digit the same width, so the dates in a list of keys line up and can be compared.
    return <time ref={ref} dateTime={value} className="tabular-nums">{shown}</time>;
  },
);
