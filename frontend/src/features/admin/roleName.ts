/**
 * T89 D3. Names the server cannot take in a path, refused before sending (measured 2026-12-13): `/` and `\\` answer
 * a 400 page; `%`, `;`, `.` and `..` answer 401, which the session boundary would treat as a sign-out. 64 is the
 * server's own limit on a role name, counted in UTF-16 units as `.length` counts them (measured 2026-12-14).
 *
 * Its own module since T93: role CREATION applies it too, so every role the SPA creates is one T89-T92 can send
 * (frozen D2). The server creates names outside it (FU-T93-1).
 */
const UNSENDABLE_ROLE_NAME = /[/\\%;]/;
export function isSendableRoleName(name: string): boolean {
  return name.length > 0 && name.length <= 64 && !UNSENDABLE_ROLE_NAME.test(name) && name !== '.' && name !== '..';
}
