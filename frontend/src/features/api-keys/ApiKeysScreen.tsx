import { Fragment, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { createAuthApi } from '../../api/client';
import { MFA_PATH } from '../../app/routes';
import {
  ActionButton, Checkbox, EntryList, FieldList, FieldListItem, FocusHolder, Form, Heading, KeyText, Screen, StatusRegion,
  SubmitButton, Text, TextField, TextLink, Timestamp,
} from '../../app/ui';
import { tabSessionBoundary } from '../../auth/tabSession';

/**
 * TASK 74 - R24's first half: create an API key, and when the server refuses because the account cannot
 * hold one, say what an API key requires and where two-factor authentication is set up.
 *
 * **THE SERVER CANNOT SAY WHY IT REFUSED, SO THIS SCREEN NEVER CLAIMS TO KNOW.** Measured against the
 * running stack on 2026-12-12: a USER with two-factor, a USER without it, and a MERCHANT whose two-factor
 * was turned off all receive the same 403 `api-key-not-authorized`, with the same title. `ApiKeyService`
 * throws one exception for "not a MERCHANT" and "no confirmed TOTP", and the SPA reads no role and has no
 * read of MFA status. So the copy is a statement about API keys, true for every one of them, and the link
 * is R24's "directing the user to enrollment" (frozen D1).
 *
 * **TASK 75 READS THE 201, ONCE, AND SHOWS THE KEY ONCE** (R24's success clause,
 * `apiKeyIsShownExactlyOnceWithAcknowledgement`). T74 streamed the body and never read it, so this screen
 * could not hold a credential before there was a view to show it in. T75 is that view, and it follows
 * T68/T70's recovery codes (`MfaEnrollmentScreen.tsx`): a one-time warning, the key described by it, a copy
 * action with an announced outcome, and an acknowledgement that gates the way on. The key lives in ONE
 * `useState`, set from the 201 and cleared on dismiss - never storage, the URL, the console or an attribute
 * (R29, agents.md:82). Proving it cannot come back after dismiss is task 76's.
 *
 * **NO SERVER STRING ON ANY ARM** (D8). The 409 for a suspended account carries the account UUID in its
 * `detail`, and the 403's title says nothing the copy does not.
 *
 * The name is sent AS TYPED (D4): the server keeps padding, and the length the visitor is told about must be
 * the length the server counts - UTF-16 units, measured with sixty two-unit emoji.
 */

const MAX_NAME_LENGTH = 100;

type Status = 'idle' | 'invalid' | 'submitting' | 'rejected' | 'failed' | 'created';

/**
 * TASK 77 (R25). The seven fields R25 names, and `keyUuid` for React's key only - NEVER rendered. Declared
 * here rather than taken whole from the generated type so the screen states, in one place, exactly what it
 * reads. Anything else the server sends is never touched (D6): the list renders an allow-list, not an object.
 */
type KeyMetadata = {
  keyUuid: string; name: string; prefix: string; scopes: string[];
  createdAt: string; lastUsedAt?: string | null; expiresAt?: string | null; revokedAt?: string | null;
};
type ListStatus = 'loading' | 'loaded' | 'failed';

/**
 * T75 D2. THE KEY IS USED ONLY IF IT IS A NON-EMPTY STRING. `?? ''` would render a number or an object the
 * contract does not allow; anything else is the unreadable view (D7). No prefix check: the contract declares
 * no pattern, and the server is the authority on its own key.
 */
function keyFrom(body: unknown): string {
  const key = (body as { plaintextKey?: unknown } | null | undefined)?.plaintextKey;
  return typeof key === 'string' ? key : '';
}

/**
 * TASK 78 (R25, *"SHALL never display secret material"*). A key is `<prefix>.<secret>`, and `prefix` is MEASURED to
 * be exactly the text before the `.` (T77 Phase 0 §2). The contract calls `prefix` *"never the credential itself"*,
 * so a well-formed one holds no `.` and passes through unchanged. If a backend regression ever sent the whole
 * credential in `prefix`, this shows only the handle: a visibly short prefix is a fixable bug, a live credential on
 * a page re-shown every visit is not (frozen D1).
 *
 * THIS IS THE ONLY GUARD, AND ONLY BEHAVIOUR ENFORCES IT: the source scan de-duplicates the fields it finds, so a
 * second, unguarded `key.prefix` render would pass it (T78 frozen §1 item 5).
 */
function prefixForDisplay(prefix: string): string {
  const dot = prefix.indexOf('.');
  return dot === -1 ? prefix : prefix.slice(0, dot);
}

export function ApiKeysScreen() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [invalidReason, setInvalidReason] = useState<'blank' | 'long'>('blank');
  // T75 D3. Three values, all reset on create and on dismiss. The acknowledgement is orthogonal to status,
  // exactly as on T70's screen: it is a state the visitor sets and can withdraw.
  const [createdKey, setCreatedKey] = useState('');
  const [copyOutcome, setCopyOutcome] = useState<'untried' | 'copied' | 'failed'>('untried');
  const [acknowledged, setAcknowledged] = useState(false);
  /*
   * T75 D4. A GENERATION, BUMPED ON EVERY CREATE AND DISMISS. A clipboard write can resolve late (a
   * permission prompt is open), and without this a visitor who copies, dismisses and creates again would
   * be told the NEW key was copied when only the old one was. Phase 3 missed it; the freeze added it.
   */
  const generation = useRef(0);
  // T77. The list, orthogonal to the create flow (frozen D8).
  const [keys, setKeys] = useState<readonly KeyMetadata[]>([]);
  const [listStatus, setListStatus] = useState<ListStatus>('loading');
  /*
   * T77 D3. THE LATEST LOAD WINS. A mount load still in flight when a dismiss starts a second one must not
   * overwrite the newer list when it finally resolves.
   */
  const listGeneration = useRef(0);
  /*
   * TASK 79 (R26, "SHALL require confirmation"). ONE confirmation at a time, by `keyUuid` (frozen D1). The Revoke
   * buttons are kept by key so Cancel and Confirm can hand focus back to the one that opened it. `inFlight` is
   * PER KEY and cleared on settle: Phase 3 proposed one flag never reset, which would have refused every revoke
   * after the first (T79 frozen §1 item 5).
   */
  const [confirming, setConfirming] = useState<string | null>(null);
  const revokeButtons = useRef(new Map<string, HTMLButtonElement>());
  const cancelRef = useRef<HTMLButtonElement>(null);
  const inFlight = useRef(new Set<string>());
  /*
   * TASK 80 (R26, "...and then call DELETE"). What the confirmed DELETE came to, named, and the keys in flight
   * MIRRORED IN STATE so their Revoke can render busy; the ref above still decides (T80 frozen D1, D4).
   */
  const [revokeOutcome, setRevokeOutcome] =
    useState<{ kind: 'revoked' | 'notFound' | 'failed'; name: string; prefix: string } | null>(null);
  const [revoking, setRevoking] = useState<ReadonlySet<string>>(new Set());
  const outcomeRef = useRef<HTMLDivElement>(null);
  /*
   * A REF, NOT `status`. Two submits dispatched before React commits `'submitting'` both read the previous
   * status, and a second `POST /api-keys` is a second live credential (D7).
   */
  const creating = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (status === 'idle' || status === 'created') headingRef.current?.focus();
  }, [status]);

  function loadKeys(): void {
    listGeneration.current += 1;
    const issued = listGeneration.current;
    setListStatus('loading');
    // A READER: the census row is `reader` / `streams: false`. A body `openapi-fetch` cannot parse rejects the
    // promise, and a body that parses to something other than an array is not a list; both are `'failed'` (D5).
    void createAuthApi(tabSessionBoundary(navigate))
      .GET('/api-keys')
      .then(({ data }) => {
        if (listGeneration.current !== issued) return;
        if (Array.isArray(data)) {
          setKeys(data as KeyMetadata[]);
          setListStatus('loaded');
        } else setListStatus('failed');
      }, () => {
        if (listGeneration.current === issued) setListStatus('failed');
      });
  }

  // T77 D4. Once on mount. Never again while a key is shown: the next load is the dismiss's. The empty
  // dependency list is deliberate: `loadKeys` is recreated every render and reads only refs and setters.
  useEffect(() => {
    loadKeys();
  }, []);

  // T79 D3. Focus to CANCEL when a confirmation opens, never to Confirm: Enter twice must not revoke a key.
  useEffect(() => {
    if (confirming !== null) cancelRef.current?.focus();
  }, [confirming]);

  // T80 D3. Focus to the outcome line whenever a new outcome is set: after a 204 the Revoke that held focus is gone.
  useEffect(() => {
    if (revokeOutcome !== null) outcomeRef.current?.focus();
  }, [revokeOutcome]);

  /** T79 D4. Close, send nothing, and give focus back to the Revoke that opened it. */
  function cancelRevoke(keyUuid: string): void {
    setConfirming(null);
    revokeButtons.current.get(keyUuid)?.focus();
  }

  /**
   * T79 D5. The ONLY place a `DELETE` is sent (D6).
   *
   * T80 D2. It branches on the STATUS and reads no body, so the census row stays `non-reader` / `streams: true`.
   * 401 is the session boundary's: it has renewed and re-sent, or it is signing the tab out (`sessionBoundary.ts`).
   * A 404 is NOT "already revoked" - a repeat DELETE of a revoked key is 204 (measured) - so it says "not found".
   * A failure MAY have revoked the key server-side, so EVERY outcome refreshes: the list is the truth.
   */
  function confirmRevoke(key: KeyMetadata): void {
    const { keyUuid } = key;
    if (inFlight.current.has(keyUuid)) return;
    inFlight.current.add(keyUuid);
    setRevoking(new Set(inFlight.current));
    setConfirming(null);
    revokeButtons.current.get(keyUuid)?.focus();
    const named = { name: key.name, prefix: prefixForDisplay(key.prefix) };
    const settle = (kind: 'revoked' | 'notFound' | 'failed' | null) => {
      inFlight.current.delete(keyUuid);
      setRevoking(new Set(inFlight.current));
      if (kind === null) return;
      setRevokeOutcome({ kind, ...named });
      loadKeys();
    };
    void createAuthApi(tabSessionBoundary(navigate))
      .DELETE('/api-keys/{keyUuid}', { params: { path: { keyUuid } }, parseAs: 'stream' })
      .then(({ response }) => {
        if (response.status === 401) settle(null);
        else if (response.status === 204) settle('revoked');
        else if (response.status === 404) settle('notFound');
        else settle('failed');
      }, () => settle('failed'));
  }

  function submit(): void {
    if (creating.current) return;
    if (name.trim() === '' || name.length > MAX_NAME_LENGTH) {
      setInvalidReason(name.trim() === '' ? 'blank' : 'long');
      setStatus('invalid');
      return;
    }
    creating.current = true;
    generation.current += 1;
    setCreatedKey('');
    setCopyOutcome('untried');
    setAcknowledged(false);
    setStatus('submitting');
    /*
     * STILL STREAMED, NOW READ - the T68 shape, and the census row is `reader` / `streams: true`.
     * `openapi-fetch`'s own parse awaits `response.json()`, which throws on a body it cannot parse, so the
     * whole call would reject and a CREATED key would be reported as a failure. ONLY THE 201 IS PARSED
     * (T75 D2): T74's other arms still branch on status alone and read nothing the server said.
     */
    void createAuthApi(tabSessionBoundary(navigate))
      .POST('/api-keys', { body: { name }, parseAs: 'stream' })
      .then(async ({ response }) => {
        const body = response.status === 201
          ? await response.clone().json().catch(() => undefined) as unknown
          : undefined;
        creating.current = false;
        if (response.status === 201) {
          setCreatedKey(keyFrom(body));
          setStatus('created');
        } else setStatus(response.status === 403 ? 'rejected' : 'failed');
      }, () => {
        creating.current = false;
        setStatus('failed');
      });
  }

  function copyKey(): void {
    // `navigator.clipboard` may be absent: jsdom has none (measured, T70), and neither does a non-secure
    // context. Absent and refused mean the same thing to the visitor, so they share one outcome.
    const clipboard = navigator.clipboard as Clipboard | undefined;
    if (clipboard === undefined) {
      setCopyOutcome('failed');
      return;
    }
    const issued = generation.current;
    // FROM STATE, NEVER THE DOM, and nothing awaits it: the acknowledgement must not depend on a clipboard
    // a policy can block.
    void clipboard.writeText(createdKey).then(
      () => { if (generation.current === issued) setCopyOutcome('copied'); },
      () => { if (generation.current === issued) setCopyOutcome('failed'); },
    );
  }

  /** T75 D6. Back to the empty form; the heading takes focus through the effect above. */
  function dismiss(): void {
    generation.current += 1;
    setCreatedKey('');
    setCopyOutcome('untried');
    setAcknowledged(false);
    setName('');
    setStatus('idle');
    // T77 D4. The new key's metadata is fetched only now, after its plaintext has left the screen.
    loadKeys();
  }

  const invalid = status === 'invalid';
  const showingKey = status === 'created' && createdKey !== '';

  return (
    <Screen>
      <Heading ref={headingRef}>{t('apiKeys.heading')}</Heading>
      {status === 'created' ? null : (
        <Form onSubmit={submit}>
          <TextField
            label={t('apiKeys.nameLabel')}
            value={name}
            onChange={setName}
            aria-invalid={invalid ? true : undefined}
            aria-describedby={invalid ? 'api-keys-name-invalid' : undefined}
          />
          <SubmitButton>{t('apiKeys.submit')}</SubmitButton>
        </Form>
      )}
      <StatusRegion>
        {status === 'submitting' ? <Text>{t('apiKeys.submitting')}</Text> : null}
        {invalid && invalidReason === 'blank'
          ? <Text id="api-keys-name-invalid">{t('apiKeys.nameRequired')}</Text> : null}
        {invalid && invalidReason === 'long'
          ? <Text id="api-keys-name-invalid">{t('apiKeys.nameTooLong')}</Text> : null}
        {status === 'rejected' ? <Text>{t('apiKeys.requirementMessage')}</Text> : null}
        {status === 'failed' ? <Text>{t('apiKeys.failureMessage')}</Text> : null}
        {showingKey && copyOutcome === 'copied' ? <Text>{t('apiKeys.copiedMessage')}</Text> : null}
        {showingKey && copyOutcome === 'failed' ? <Text>{t('apiKeys.copyFailedMessage')}</Text> : null}
        {listStatus === 'loading' ? <Text>{t('apiKeys.listLoading')}</Text> : null}
        {listStatus === 'loaded' && keys.length === 0 ? <Text>{t('apiKeys.listEmpty')}</Text> : null}
        {listStatus === 'failed' ? <Text>{t('apiKeys.listFailure')}</Text> : null}
        {/* T80 D3. In the region that exists from first render, so the change is announced; in a holder, so focus
            has somewhere to go when the Revoke that held it disappears. */}
        {revokeOutcome ? (
          <FocusHolder ref={outcomeRef}>
            <Text>
              {revokeOutcome.kind === 'revoked'
                ? t('apiKeys.revokedMessage', { name: revokeOutcome.name, prefix: revokeOutcome.prefix })
                : revokeOutcome.kind === 'notFound'
                  ? t('apiKeys.revokeNotFoundMessage', { name: revokeOutcome.name, prefix: revokeOutcome.prefix })
                  : t('apiKeys.revokeFailedMessage', { name: revokeOutcome.name, prefix: revokeOutcome.prefix })}
            </Text>
          </FocusHolder>
        ) : null}
      </StatusRegion>
      {/* T75. THE WARNING BEFORE THE KEY IN DOCUMENT ORDER, AND THE KEY AND THE BOX POINT BACK AT IT, so a
          visitor who lands on either by rotor still hears why it matters. The order is the sentence: here is
          your key, take it, say you have, go on. The dismiss is RENDERED or not, never disabled. */}
      {showingKey ? (
        <>
          <Text id="api-keys-key-warning">{t('apiKeys.keyWarning')}</Text>
          <KeyText aria-describedby="api-keys-key-warning">{createdKey}</KeyText>
          <ActionButton onClick={copyKey}>{t('apiKeys.copyAction')}</ActionButton>
          <Checkbox
            label={t('apiKeys.acknowledgeLabel')}
            checked={acknowledged}
            onChange={setAcknowledged}
            aria-describedby="api-keys-key-warning"
          />
          {acknowledged ? <ActionButton onClick={dismiss}>{t('apiKeys.dismissAction')}</ActionButton> : null}
        </>
      ) : null}
      {/* T75 D7. Created, but nothing usable to show: not a failure, and not a dead end - there is nothing
          to acknowledge, so the way back is ungated. */}
      {status === 'created' && createdKey === '' ? (
        <>
          <Text>{t('apiKeys.keyUnreadableMessage')}</Text>
          <ActionButton onClick={dismiss}>{t('apiKeys.dismissAction')}</ActionButton>
        </>
      ) : null}
      {status === 'rejected'
        ? <TextLink to={`/${MFA_PATH}`}>{t('apiKeys.requirementAction')}</TextLink>
        : null}
      {/* T77. R25's seven fields, IN R25's ORDER, each named - never the object (D6). `keyUuid` is React's key
          and nothing else. The three nulls read as three different words (D7). */}
      {keys.length > 0 ? (
        <EntryList label={t('apiKeys.listLabel')}>
          {keys.map((key) => (
            <Fragment key={key.keyUuid}>
            <FieldList>
              <FieldListItem label={t('apiKeys.nameLabel')}>{key.name}</FieldListItem>
              <FieldListItem label={t('apiKeys.prefixLabel')}>{prefixForDisplay(key.prefix)}</FieldListItem>
              <FieldListItem label={t('apiKeys.scopesLabel')}>
                {key.scopes.length > 0 ? key.scopes.join(', ') : t('apiKeys.noScopes')}
              </FieldListItem>
              <FieldListItem label={t('apiKeys.createdAtLabel')}>
                <Timestamp value={key.createdAt} locale={i18n.language} />
              </FieldListItem>
              <FieldListItem label={t('apiKeys.lastUsedAtLabel')}>
                {key.lastUsedAt ? <Timestamp value={key.lastUsedAt} locale={i18n.language} /> : t('apiKeys.neverUsed')}
              </FieldListItem>
              <FieldListItem label={t('apiKeys.expiresAtLabel')}>
                {key.expiresAt ? <Timestamp value={key.expiresAt} locale={i18n.language} /> : t('apiKeys.doesNotExpire')}
              </FieldListItem>
              <FieldListItem label={t('apiKeys.revokedAtLabel')}>
                {key.revokedAt ? <Timestamp value={key.revokedAt} locale={i18n.language} /> : t('apiKeys.active')}
              </FieldListItem>
            </FieldList>
            {/* T79 D2. Only an ACTIVE key can be revoked; the text names it by name AND guarded prefix, so two
                keys with one name still get two different buttons. */}
            {key.revokedAt ? null : (
              <ActionButton
                ref={(button) => {
                  if (button) revokeButtons.current.set(key.keyUuid, button);
                  else revokeButtons.current.delete(key.keyUuid);
                }}
                aria-busy={revoking.has(key.keyUuid)}
                onClick={() => {
                  // T80 D4, D5. Busy: nothing. Otherwise the step opens and the last outcome is cleared.
                  if (revoking.has(key.keyUuid)) return;
                  setRevokeOutcome(null);
                  setConfirming(key.keyUuid);
                }}
              >
                {t('apiKeys.revokeAction', { name: key.name, prefix: prefixForDisplay(key.prefix) })}
              </ActionButton>
            )}
            {/* T79 D3. Inline, in this key's entry. NOT a new live region: one inserted with its content is not
                reliably announced. Cancel, focused on open, is DESCRIBED by the message, so focusing it reads it. */}
            {confirming === key.keyUuid ? (
              <>
                <Text id="api-keys-revoke-message">
                  {t('apiKeys.revokeConfirmMessage', { name: key.name, prefix: prefixForDisplay(key.prefix) })}
                </Text>
                <ActionButton ref={cancelRef} aria-describedby="api-keys-revoke-message"
                  onClick={() => cancelRevoke(key.keyUuid)}>
                  {t('apiKeys.revokeCancelAction')}
                </ActionButton>
                <ActionButton onClick={() => confirmRevoke(key)}>
                  {t('apiKeys.revokeConfirmAction')}
                </ActionButton>
              </>
            ) : null}
            </Fragment>
          ))}
        </EntryList>
      ) : null}
    </Screen>
  );
}
