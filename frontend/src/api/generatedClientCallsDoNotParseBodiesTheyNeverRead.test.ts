import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * TASK 175 — a call that does not read the body must not let the library parse it.
 *
 * `openapi-fetch` parses the reply body on its own behalf. For a call whose settle handler never looks at
 * `data`, that parse is pure liability: a reply whose body is not valid JSON makes the promise REJECT with a
 * SyntaxError, and a handler written as `.then(ok, failure)` cannot tell that from a dropped connection.
 * Three screens were written that way and all three shipped a user-visible bug:
 *
 *   - `ResendVerificationScreen` told a visitor "we could not send that" about an email the server HAD sent
 *     (task 51).
 *   - `VerifyScreen` told a visitor whose verification SUCCEEDED that their link was not valid (task 175).
 *   - `RegisterScreen` left the form unchanged, so the visitor saw nothing happen and would submit a second
 *     registration for an address the server had already accepted (task 175).
 *
 * Every one was invisible to the whole suite, because the contract declares `204` and `202` and every fixture
 * answers the way the contract says. THIS FILE EXISTS SO THE FOURTH ONE IS NOT WRITTEN.
 *
 * WHY THE RULE IS NOT "ALWAYS PASS parseAs": three calls legitimately READ the body, and for them a parse
 * failure IS a failure - no token, no profile, no account. A blanket rule would break them and a blanket ban
 * would let the defect back. The invariant is narrower than either: IF YOU DO NOT READ THE BODY, DO NOT LET
 * THE LIBRARY PARSE IT.
 */

const SRC = dirname(dirname(new URL(import.meta.url).pathname));

/**
 * HOW A CLIENT IS IDENTIFIED, and the first draft of this scan got it wrong twice.
 *
 * It looked only for a factory call in the same expression. That found three of the six call sites. The two
 * `profile/` readers DO NOT CALL A FACTORY AT ALL - the client arrives as a function PARAMETER, typed
 * `OidcApi` or `AuthApi` (`readProfile(api: OidcApi, …)`), so there is no `create…()` anywhere in either
 * file. A scan keyed on factories alone is structurally blind to every call site that takes its client as an
 * argument, which is the shape a testable module naturally has.
 *
 * So a client-bearing identifier is one of: bound from a factory, or declared with a client TYPE. Both lists
 * are asserted against `api/client.ts` below, so adding a factory or a type without telling this scan breaks
 * a case rather than silently shrinking its reach.
 */
const FACTORY = /\bcreate\w*(?:Api|Client)\s*\(/;
/** Relative to the repository root, which is two levels above `frontend/src`. A move breaks the read, and a
 *  failed read is the correct outcome: the audit below cannot be allowed to silently stop happening. */
const PACKAGE_INDEX = 'libs/ts/api-client/src/index.ts';
// TASK 98 (D2): `PaymentsApi`, the third client type. TASK 123 (D1): `NotificationsApi`, the fourth.
const CLIENT_TYPES = ['AuthApi', 'NotificationsApi', 'OidcApi', 'PaymentsApi'];

type Site = { file: string; method: string; kind: 'reader' | 'non-reader'; streams: boolean };

async function productionFiles(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await productionFiles(full)));
    else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) out.push(full);
  }
  return out;
}

const stripComments = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(?<!:)\/\/[^\n]*/g, '');

/**
 * Collects one row per generated-client call, working in LINES rather than by character offsets.
 *
 * The first draft looked backwards for the nearest `;` or `{` to find where the statement began. That is what
 * misclassified `codeExchange.ts`: its call is `const { data } = await createOidcClient().POST(…)`, and the
 * nearest `{` is the DESTRUCTURING BRACE, so the slice began after `const {` and the binding that makes it a
 * reader had been cut off. A brace is not a statement boundary when the statement starts by destructuring.
 */
function sitesIn(file: string, source: string): Site[] {
  const lines = stripComments(source).split('\n');
  const clientNames = new Set<string>();
  for (const line of lines) {
    for (const m of line.matchAll(/\b(?:const|let|var)\s+(\w+)\s*=\s*(?:await\s+)?create\w*(?:Api|Client)\s*\(/g)) {
      clientNames.add(m[1]!);
    }
    for (const type of CLIENT_TYPES) {
      for (const m of line.matchAll(new RegExp(`\\b(\\w+)\\s*:\\s*${type}\\b`, 'g'))) clientNames.add(m[1]!);
    }
  }

  const sites: Site[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const call = /\.\s*(POST|GET|PUT|PATCH|DELETE)\s*\(/.exec(lines[i]!);
    if (!call) continue;

    // The statement starts at the nearest line at or above this one that OPENS a statement, and runs to the
    // first line at or below that closes one. Both ends matter and they sit on opposite sides of the call: an
    // `await` binding comes before it, a `.then` settle handler after it.
    let start = i;
    while (start > 0 && !/^\s*(?:const|let|var|void|return|await|export|if|})/.test(lines[start]!)) start -= 1;
    let end = i;
    while (end < lines.length - 1 && !/;\s*$/.test(lines[end]!)) end += 1;
    const statement = lines.slice(start, end + 1).join('\n');

    const named = [...clientNames].some((n) => new RegExp(`\\b${n}\\s*\\.\\s*(?:POST|GET|PUT|PATCH|DELETE)\\s*\\(`).test(statement));
    if (!FACTORY.test(statement) && !named) continue;

    // A READER binds the result, names `data` in a settle handler, or PARSES THE RESPONSE ITSELF. All
    // THREE shapes are needed. The first two were here from the start because all three readers in this
    // bundle `await`, so a scan that only inspected `.then` callbacks would have called every one of them a
    // non-reader and demanded the option on exactly the calls that must not have it.
    //
    // TASK 68 ADDED THE THIRD, and it was wrong in the dangerous direction before that. A call that streams
    // and then reads `response.clone().json()` is as much a reader as one that binds `data` - the body is
    // read either way - but this scan saw only the `{ response }` destructure and classified it a
    // NON-reader. The census row would then have had to claim `non-reader`, which is false, and a future
    // task reading that row would conclude the screen ignores a body it depends on.
    const bound = /\b(?:const|let|var)\s+(?:\{[^}]*\}|\w+)\s*=\s*await\b/.test(statement);
    const namesData = /\.then\s*\(\s*(?:async\s*)?\(\s*\{[^}]*\bdata\b/.test(statement);
    const parsesItself = /\bresponse(?:\.clone\(\))?\s*\.\s*(?:json|text|blob|arrayBuffer)\s*\(/.test(statement);
    sites.push({
      file: relative(SRC, file),
      method: call[1]!,
      kind: bound || namesData || parsesItself ? 'reader' : 'non-reader',
      streams: /parseAs:\s*'stream'/.test(statement),
    });
  }
  return sites;
}

describe('generatedClientCallsDoNotParseBodiesTheyNeverRead', () => {
  it('knows every factory and client type that api/client.ts exports, so its reach cannot shrink quietly', async () => {
    // THE SCAN'S OWN REACH IS THE THING MOST LIKELY TO ROT. A new factory or a new exported client type would
    // leave it finding fewer call sites than exist, and a scan that finds nothing passes. This case fails the
    // day `client.ts` grows one, which forces the lists above to be updated rather than silently outgrown.
    const client = stripComments(await readFile(join(SRC, 'api/client.ts'), 'utf8'));

    const factories = [...client.matchAll(/export function (create\w+)\s*\(/g)].map((m) => m[1]!).sort();
    expect(factories, 'api/client.ts exports a factory this scan has never been told about')
      // TASK 98 (D2): `createPaymentsApi`, behind the same boundary. TASK 123 (D1): `createNotificationsApi`, likewise.
      .toEqual(['createAuthApi', 'createNotificationsApi', 'createOidcApi', 'createPaymentsApi', 'createPublicAuthApi']);
    // Tested as a CALL, because `FACTORY` requires the opening parenthesis - the first draft asserted the
    // bare name against it and failed on every factory, which is the whole value of running a claim.
    for (const factory of factories) {
      expect(`${factory}(`, `${factory} does not match the factory pattern, so calls through it are invisible`)
        .toMatch(FACTORY);
    }

    const types = [...client.matchAll(/export type (\w+) = ReturnType</g)].map((m) => m[1]!).sort();
    expect(types, 'api/client.ts exports a client type this scan has never been told about')
      .toEqual([...CLIENT_TYPES].sort());

    // AND THE PACKAGE'S OWN FACTORIES, which is the hole phase 7 reported on itself as OQ-T175-7 and Kimi
    // confirmed as its only Medium. `codeExchange` does not import from `api/client.ts` at all - it takes
    // `createOidcClient` straight from `@themistra/api-client` - so auditing only the local module left the
    // package free to grow a factory that widened the surface without breaking a case.
    const pkg = stripComments(await readFile(join(SRC, '..', '..', PACKAGE_INDEX), 'utf8'));
    const packaged = [...pkg.matchAll(/export function (create\w+)\s*\(/g)].map((m) => m[1]!).sort();
    expect(packaged, '@themistra/api-client exports a factory this scan has never been told about')
      // TASK 98 (D2): `createPaymentsClient`, generated from payments.yaml. TASK 123 (D1): `createNotificationsClient`.
      .toEqual(['createAuthClient', 'createNotificationsClient', 'createOidcClient', 'createPaymentsClient']);
    for (const factory of packaged) {
      expect(`${factory}(`, `${factory} does not match the factory pattern, so calls through it are invisible`)
        .toMatch(FACTORY);
    }
  });

  it('classifies each call SHAPE the way it is documented to, measured on source rather than reasoned about', () => {
    // WHY A FIXTURE AND NOT A WIDER REGEX. Kimi's phase 8 (I11) noticed that `.then((r) => r.data)` reads the
    // body and is classified a NON-READER here, and recommended broadening the reader test to `.data`
    // anywhere in the statement. That was declined, and the asymmetry is the reason:
    //
    //   a false NON-READER demands `parseAs` on a call that reads the body - it FAILS LOUDLY, and someone
    //     must look at it (Kimi's own phase 3 design erred this way, and phase 6 caught it);
    //   a false READER is EXEMPT FROM THE RULE - the scan goes green and the defect that cost three screens
    //     can ship a fourth time.
    //
    // A safety scan must err toward the loud mistake, so the narrow test stays. What this case adds is the
    // thing a regex argument cannot give: the classifier measured on source, one row per shape, so the day
    // someone widens it they must change a case that records what the old answer was.
    //
    // It also exercises `.PUT`, `.PATCH` and `.DELETE`, which NO PRODUCTION CALL SITE USES (Kimi I13). Those
    // branches of the pattern were matched against nothing at all, and a pattern aimed at nothing is what
    // task 37 paid to learn - its forbidden-call regex turned out to forbid an impossible call shape.
    const fixture = [
      "import { createAuthClient } from '@themistra/api-client';",
      "import type { AuthApi } from './client';",
      '',
      'export async function readsByAwait() {',
      "  const { data } = await createAuthClient().GET('/a');",
      '  return data;',
      '}',
      '',
      'export async function readsByDestructuredThen() {',
      "  return createAuthClient().PUT('/b').then(({ data }) => data);",
      '}',
      '',
      'export function readsByPropertyAccess() {',
      "  return createAuthClient().PATCH('/c').then((r) => r.data);",
      '}',
      '',
      'export function takesClientAsAParameter(api: AuthApi) {',
      "  void api.DELETE('/d');",
      '}',
      '',
      'export function neverReads() {',
      "  void createAuthClient().POST('/e', { body: {} });",
      '}',
      '',
      'export function neverReadsButStreams() {',
      "  void createAuthClient().POST('/f', { body: {}, parseAs: 'stream' });",
      '}',
      '',
      'export function notAClientAtAll(thing: SomethingElse) {',
      "  void thing.POST('/g');",
      '}',
      '',
    ].join('\n');

    expect(sitesIn(join(SRC, 'fixture.ts'), fixture), 'a documented call shape classifies differently now')
      .toEqual([
        { file: 'fixture.ts', method: 'GET', kind: 'reader', streams: false },
        { file: 'fixture.ts', method: 'PUT', kind: 'reader', streams: false },
        // THE SHAPE KIMI NAMED, pinned as a NON-reader on purpose. If this row ever reads `reader`, someone
        // has widened the classifier into the silent-failure direction and must say why here.
        { file: 'fixture.ts', method: 'PATCH', kind: 'non-reader', streams: false },
        { file: 'fixture.ts', method: 'DELETE', kind: 'non-reader', streams: false },
        { file: 'fixture.ts', method: 'POST', kind: 'non-reader', streams: false },
        { file: 'fixture.ts', method: 'POST', kind: 'non-reader', streams: true },
      ]);

    // AND IT DOES NOT OVER-MATCH. `thing.POST('/g')` is a call on something that is neither a factory result
    // nor typed as a client, and it must be absent - seven calls in the fixture, six rows. A scan that
    // matched every `.POST(` in the tree would be unusable, and would hide its own imprecision behind a
    // green census.
    expect(sitesIn(join(SRC, 'fixture.ts'), fixture).length, 'a non-client call was counted as a client call')
      .toBe(6);
  });

  it('finds every generated-client call, and the census is ASSERTED so an empty scan fails (AC10)', async () => {
    const files = await productionFiles(SRC);
    const sites = (await Promise.all(files.map(async (f) => sitesIn(f, await readFile(f, 'utf8')))))
      .flat()
      .sort((a, b) => a.file.localeCompare(b.file) || a.method.localeCompare(b.method));

    // THE WHOLE TABLE IS THE ASSERTION. It pins the census, every classification and every option in one
    // comparison, so adding a call site, moving one, or changing what one reads all break this case and have
    // to be argued for. A bare `toHaveLength` would let a new non-reading call in as soon as someone bumped
    // the number.
    expect(sites, 'the set of generated-client calls changed - every row here is a decision').toEqual([
      // THE THREE READERS. Exempt because for them a parse failure IS a failure: no token, no profile, no
      // account. Two of them take their client as a PARAMETER and name no factory at all.
      { file: 'auth/codeExchange.ts', method: 'POST', kind: 'reader', streams: false },
      // TASK 52 - THE FIRST CALL IN THE BUNDLE WRITTEN WITH THE OPTION FROM BIRTH, which is what this scan
      // was built for. The three rows around it were each retrofitted after a visitor-facing bug; this one
      // arrived already correct, and the only case that fired when it appeared was the census below - not
      // the invariant. That asymmetry is the scan working: a new non-reading call that STREAMS changes the
      // census and nothing else, while one that does not would fail both.
      // TASK 55 - the first row in this census whose call is AUTHENTICATED. Same classification all the
      // same: it destructures `{ response }`, never `data`, so the scan reads it as a non-reader.
      { file: 'features/account/ChangePasswordScreen.tsx', method: 'POST', kind: 'non-reader', streams: true },
      { file: 'features/account/PasswordResetRequestScreen.tsx', method: 'POST', kind: 'non-reader', streams: true },
      // TASK 53. A non-reader although it DOES consult `response.ok` - the classifier asks whether the
      // BODY is read, and `{ response }` is neither an awaited binding nor a `data` destructure. R15
      // needs success told apart from failure, which is the exact opposite of task 52's screen.
      { file: 'features/account/PasswordResetScreen.tsx', method: 'POST', kind: 'non-reader', streams: true },
      { file: 'features/account/RegisterScreen.tsx', method: 'POST', kind: 'non-reader', streams: true },
      { file: 'features/account/ResendVerificationScreen.tsx', method: 'POST', kind: 'non-reader', streams: true },
      // 2026-12-24 (owner): "Sign out everywhere". It reads `response.ok` and never the body, and streams.
      { file: 'features/account/SessionsScreen.tsx', method: 'DELETE', kind: 'non-reader', streams: true },
      { file: 'features/account/VerifyScreen.tsx', method: 'POST', kind: 'non-reader', streams: true },
      // TASK 82 - `GET /admin/accounts/{accountUuid}` (R27, D-033). A READER: the 200 body is the account
      // record, and a body that does not parse is a failed lookup. The settle handler reads `data` only on 200.
      // TASK 83 (placed first: `DELETE` < `GET`) - `DELETE /admin/accounts/{accountUuid}`, sent only from a
      // confirmation. T75's shape: STREAMED, and only the 200 is read with `response.clone().json()`, because the
      // account WAS deleted whatever that body says, and the client's own parse would turn a bad body into a
      // reported failure (frozen D5).
      // TASK 90 (frozen D3; placed first: `non-reader` < `reader`) - `DELETE …/roles/{roleName}`: a 204, never
      // read and streamed, as T89's POST on the same path.
      { file: 'features/admin/AccountLookup.tsx', method: 'DELETE', kind: 'non-reader', streams: true },
      // TASK 92 (frozen D5) - `DELETE …/role-templates/{templateName}`: T90's shape, a second never-read DELETE.
      { file: 'features/admin/AccountLookup.tsx', method: 'DELETE', kind: 'non-reader', streams: true },
      { file: 'features/admin/AccountLookup.tsx', method: 'DELETE', kind: 'reader', streams: true },
      { file: 'features/admin/AccountLookup.tsx', method: 'GET', kind: 'reader', streams: false },
      // TASK 88 (frozen D1) - `GET …/roles`, sent only after the lookup's 200 for the shown account. A SECOND GET,
      // the lookup's shape: the client parses, and `data` is read on 200 (a string array; anything else is failed).
      { file: 'features/admin/AccountLookup.tsx', method: 'GET', kind: 'reader', streams: false },
      // 2026-12-24 (owner) - `GET /admin/accounts?email=`, the lookup by email. A reader: the lookup's own shape.
      { file: 'features/admin/AccountLookup.tsx', method: 'GET', kind: 'reader', streams: false },
      // TASK 84 - `POST /admin/accounts/{accountUuid}/activate`, sent only from a confirmation. The same shape as
      // T83's DELETE above, and for the same reason: the account WAS activated whatever the 200's body says.
      { file: 'features/admin/AccountLookup.tsx', method: 'POST', kind: 'reader', streams: true },
      // TASK 85 (frozen D2) - `POST …/suspend` on the shown account, ADMIN's: T84's shape exactly, a second POST row.
      { file: 'features/admin/AccountLookup.tsx', method: 'POST', kind: 'reader', streams: true },
      // TASK 85 (frozen D6) - the same `POST …/suspend` from COMPLIANCE's ID-only form. NEVER READ: the 200 carries
      // the email and the new status (measured), which COMPLIANCE must not see (owner, OQ-T84-4), so the call is
      // settled on its status alone and streamed so the client parses nothing either.
      // TASK 86 (frozen D1) - ADMIN's reinstate, reading its 200 (the shown status), as T84's and T85's.
      { file: 'features/admin/AccountLookup.tsx', method: 'POST', kind: 'reader', streams: true },
      // TASK 87 (frozen D1) - ADMIN's unlock, reading its 200: whatever status the server returns is shown.
      { file: 'features/admin/AccountLookup.tsx', method: 'POST', kind: 'reader', streams: true },
      // TASK 89 (frozen D4) - `POST …/roles/{roleName}`: a 204 with nothing to read, so NEVER READ and streamed, as
      // this census requires of every non-reader. The Roles row is re-read through T88's GET instead.
      { file: 'features/admin/AccountLookup.tsx', method: 'POST', kind: 'non-reader', streams: true },
      // TASK 91 (frozen D5) - `POST …/role-templates/{templateName}`: T89's shape, a second never-read POST.
      { file: 'features/admin/AccountLookup.tsx', method: 'POST', kind: 'non-reader', streams: true },
      // TASK 97 (frozen D2, D3) - `GET /admin/audit`: a page of events, read and validated, for ADMIN and COMPLIANCE.
      { file: 'features/admin/AuditLog.tsx', method: 'GET', kind: 'reader', streams: false },
      { file: 'features/admin/ComplianceAccountActions.tsx', method: 'POST', kind: 'non-reader', streams: true },
      // TASK 86 (frozen D5) - COMPLIANCE's reinstate, never read, as its suspend.
      { file: 'features/admin/ComplianceAccountActions.tsx', method: 'POST', kind: 'non-reader', streams: true },
      // TASK 87 (frozen D2) - COMPLIANCE's unlock, never read.
      { file: 'features/admin/ComplianceAccountActions.tsx', method: 'POST', kind: 'non-reader', streams: true },
      // TASK 94 (frozen D1) - `GET /admin/roles`: every role, read and validated (placed first: `GET` < `POST`).
      // 2026-12-26 (owner) - the hold queue: the list is read, and each decision (re-screen, chain check, close) reads
      // the decision the server returns - RELEASED, CLOSED or STILL_HELD with why - so all four are readers.
      { file: 'features/admin/HeldPayments.tsx', method: 'GET', kind: 'reader', streams: false },
      { file: 'features/admin/HeldPayments.tsx', method: 'POST', kind: 'reader', streams: false },
      { file: 'features/admin/HeldPayments.tsx', method: 'POST', kind: 'reader', streams: false },
      { file: 'features/admin/HeldPayments.tsx', method: 'POST', kind: 'reader', streams: false },
      // 2026-12-24 (owner) - the pending merchant requests: the list is read; approve and decline settle on the
      // status alone (200, 404, 409), so they stream and never read the body.
      { file: 'features/admin/MerchantRequests.tsx', method: 'GET', kind: 'reader', streams: false },
      { file: 'features/admin/MerchantRequests.tsx', method: 'POST', kind: 'non-reader', streams: true },
      { file: 'features/admin/MerchantRequests.tsx', method: 'POST', kind: 'non-reader', streams: true },
      { file: 'features/admin/RoleCatalogue.tsx', method: 'GET', kind: 'reader', streams: false },
      // TASK 93 (frozen D6) - `POST /admin/roles`: the 201's body is never read; the snapshot names the role.
      { file: 'features/admin/RoleCatalogue.tsx', method: 'POST', kind: 'non-reader', streams: true },
      // TASK 96 (frozen D1, D3) - `GET /admin/role-templates`: every template, read and validated (`GET` < `POST`).
      { file: 'features/admin/TemplateCatalogue.tsx', method: 'GET', kind: 'reader', streams: false },
      // TASK 95 (frozen D6) - `POST /admin/role-templates`: the 201's body is never read; the snapshot names it.
      { file: 'features/admin/TemplateCatalogue.tsx', method: 'POST', kind: 'non-reader', streams: true },
      // TASK 74 ADDED THIS ROW AS `non-reader`, AND TASK 75 FLIPPED ONE COLUMN. T74 must not hold the 201's
      // `plaintextKey` before a view existed to show it; T75 is that view, so the screen now reads the 201
      // - and ONLY the 201 - with `response.clone().json()`, the T68 shape: `openapi-fetch`'s own parse
      // throws on an unparseable body and would report a created key as a failure. So `reader` /
      // `streams: true`, the second such row after the MFA confirm call.
      // TASK 79 (placed first: the census sorts by file, then METHOD, and `DELETE` < `GET` < `POST`) - `DELETE /api-keys/{keyUuid}`, sent only from a confirmation (R26). STREAMED AND NEVER READ: the
      // 204 has no body, and T80 branches on the status alone.
      { file: 'features/api-keys/ApiKeysScreen.tsx', method: 'DELETE', kind: 'non-reader', streams: true },
      // TASK 77 - `GET /api-keys`, the key list (R25). A READER that lets the client parse: the body is the list
      // itself, and a body that does not parse is a failed load, which is exactly what the rejected promise
      // gives (frozen D5). Nothing created hangs on it, unlike the POST above.
      { file: 'features/api-keys/ApiKeysScreen.tsx', method: 'GET', kind: 'reader', streams: false },
      { file: 'features/api-keys/ApiKeysScreen.tsx', method: 'POST', kind: 'reader', streams: true },
      // TASK 100 (frozen D2) - `GET /api/v1/invoices/{invoiceUuid}` and `…/payments`: one invoice and its payments,
      // both READERS that let the client parse. A body that does not parse is a failed read, which is what each
      // read's rejection gives (D5): the invoice's fails the screen, the payments' only the shortfall.
      // TASK 129 (frozen D3, D4) - `GET /api/v1/exports/transactions`: a READER, as a blob, saved unchanged.
      { file: 'features/invoices/ExportForm.tsx', method: 'GET', kind: 'reader', streams: false },
      // TASK 104 - the create form reads the 201 body (the new id) and the 400 body (the violated fields).
      { file: 'features/invoices/InvoiceCreateForm.tsx', method: 'POST', kind: 'reader', streams: false },
      { file: 'features/invoices/InvoiceDetailScreen.tsx', method: 'GET', kind: 'reader', streams: false },
      { file: 'features/invoices/InvoiceDetailScreen.tsx', method: 'GET', kind: 'reader', streams: false },
      // TASK 98 (frozen D6) - `GET /api/v1/invoices`: every invoice, read and validated. The first payments call.
      { file: 'features/invoices/InvoicesScreen.tsx', method: 'GET', kind: 'reader', streams: false },
      // TASK 114 (frozen D4) - `GET /api/v1/receipts/{receiptUuid}`: the signed receipt, a READER; a body that does not
      // parse, or fails a field, is a failed read.
      { file: 'features/invoices/ReceiptScreen.tsx', method: 'GET', kind: 'reader', streams: false },
      // TASK 115 (frozen D1) - the receipt's own invoice's payments, for its status: a READER through `readPayments`.
      { file: 'features/invoices/ReceiptScreen.tsx', method: 'GET', kind: 'reader', streams: false },
      // 2026-12-24 (owner) - the caller's own merchant request: both read the request the server returns.
      { file: 'features/merchant/MerchantAccess.tsx', method: 'GET', kind: 'reader', streams: false },
      { file: 'features/merchant/MerchantAccess.tsx', method: 'POST', kind: 'reader', streams: false },
      // TASK 66 - the FIRST reader among the screens, and the reason it reads is the contract: the 201 on
      // `POST /accounts/me/mfa/totp` carries `provisioningUri`, which the screen needs, so `parseAs` is
      // absent on purpose. Every row above it either ignores its body or streams it.
      /*
       * TASK 71, AND THE FIRST `DELETE` ROW IN THIS CENSUS - the first `DELETE` the application sends at
       * all. Three other delete operations are generated (`revokeAllOwnSessions`, `revokeOwnSession`,
       * `revokeApiKey`) and none is called yet.
       *
       * A NON-READER BY CONSTRUCTION RATHER THAN BY EXEMPTION, which is the distinction T68's note above
       * is about. The outcome is decided by `response.status` alone - 204 disabled, 400 wrong password,
       * 401 wrong code, all measured against the running server - and a status needs no parse. So there
       * is no body this call could read, and `parseAs: 'stream'` is what the invariant below requires.
       */
      { file: 'features/mfa/MfaEnrollmentScreen.tsx', method: 'DELETE', kind: 'non-reader', streams: true },
      { file: 'features/mfa/MfaEnrollmentScreen.tsx', method: 'POST', kind: 'reader', streams: false },
      // TASK 68 FLIPPED THIS ROW IN BOTH COLUMNS, AND THE ARGUMENT FOR THE OLD VALUE IS WORTH KEEPING
      // BECAUSE IT WAS RIGHT AT THE TIME. T67 added this row as `non-reader` / `streams: true`: its confirm
      // call's 200 carried ten recovery codes that were "T68's to show, exactly once", so the screen
      // deliberately did not read them - which made `parseAs: 'stream'` mandatory under the invariant
      // below, and T67's first implementation lacked it. This scan is what said so: without it, a 200 whose
      // body was not valid JSON would have reached the failure arm and told a visitor their enrollment
      // failed after the server had confirmed it.
      //
      // T68 IS THAT TASK, AND THIS IS THE FIRST ROW IN THE CENSUS THAT IS BOTH A READER AND A STREAMER.
      // T68's plan was to flip it to `reader` / `streams: false` and let `openapi-fetch` parse. MEASUREMENT
      // REFUSED THAT: `openapi-fetch` awaits `response.json()`, which THROWS on an unparseable body, so the
      // whole call rejects and the screen shows its confirm FAILURE line on a 200. T68's suite caught it.
      //
      // For this one operation that answer is unacceptable, which is the same reason T67 streamed in the
      // first place: `confirmIfUnconfirmed` is atomic and one-shot, so by the time a body exists the
      // enrollment is confirmed irreversibly, and a visitor told it failed retries into a 409 and never
      // sees a recovery code again. So the screen keeps the stream, clones the response and parses it with
      // a catch, and an unparseable 200 reads as "set up, and we could not show your codes".
      //
      // THE INVARIANT BELOW IS SATISFIED, NOT EVADED. It forbids a NON-READER that does not stream - a call
      // that ignores its body while letting the client parse it. A reader that streams and parses
      // defensively is the opposite failure mode and is the only shape that gets this operation right.
      { file: 'features/mfa/MfaEnrollmentScreen.tsx', method: 'POST', kind: 'reader', streams: true },
      /*
       * TASK 72's REGENERATE CALL - the THIRD `POST` row for this one file, and its position is a rule
       * rather than a preference. The comparator is `file` then `method` with NO tiebreak, and
       * `Array.prototype.sort` is stable, so rows tying on both keep DISCOVERY order, which is source
       * order: `begin` (no `parseAs`, so `streams: false`), `confirm`, then `regenerate`.
       *
       * `reader` / `streams: true` is the shape T68 established for `confirm` and for the same reason: a
       * call that streams and then reads `response.clone().json()` is as much a reader as one that binds
       * `data`. This call reads two bodies - the 200's codes, and the 400's problem `type`, because a 400
       * on this path is either `current-password-mismatch` or `validation-error` and the status alone
       * cannot tell a visitor which credential was refused.
       */
      { file: 'features/mfa/MfaEnrollmentScreen.tsx', method: 'POST', kind: 'reader', streams: true },
      // TASK 123 (frozen D5) - `GET /notifications/unread`: every unread notification, a READER through `readUnread`.
      { file: 'features/notifications/NotificationsScreen.tsx', method: 'GET', kind: 'reader', streams: false },
      { file: 'profile/readAccount.ts', method: 'GET', kind: 'reader', streams: false },
      { file: 'profile/readProfile.ts', method: 'GET', kind: 'reader', streams: false },
    ]);
  });

  it('holds the invariant itself, so a new non-reading call fails even if the table above is edited', async () => {
    const files = await productionFiles(SRC);
    const sites = (await Promise.all(files.map(async (f) => sitesIn(f, await readFile(f, 'utf8'))))).flat();

    expect(sites.length, 'the scan found no generated-client calls at all, so it is measuring nothing')
      .toBeGreaterThan(3);

    const offenders = sites.filter((s) => s.kind === 'non-reader' && !s.streams)
      .map((s) => `${s.file} (${s.method})`);
    expect(offenders, 'a call that never reads the body lets openapi-fetch parse it, so a reply that is not '
      + 'valid JSON reaches its failure arm and the visitor is told the request failed when it did not')
      .toEqual([]);
  });
});
