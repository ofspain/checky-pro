import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { createAuthApi } from '../../api/client';
import { MFA_PATH } from '../../app/routes';
import {
  ActionButton, Checkbox, Form, Heading, KeyText, Screen, StatusRegion, SubmitButton, Text, TextField, TextLink,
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
 * T75 D2. THE KEY IS USED ONLY IF IT IS A NON-EMPTY STRING. `?? ''` would render a number or an object the
 * contract does not allow; anything else is the unreadable view (D7). No prefix check: the contract declares
 * no pattern, and the server is the authority on its own key.
 */
function keyFrom(body: unknown): string {
  const key = (body as { plaintextKey?: unknown } | null | undefined)?.plaintextKey;
  return typeof key === 'string' ? key : '';
}

export function ApiKeysScreen() {
  const { t } = useTranslation();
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
  /*
   * A REF, NOT `status`. Two submits dispatched before React commits `'submitting'` both read the previous
   * status, and a second `POST /api-keys` is a second live credential (D7).
   */
  const creating = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (status === 'idle' || status === 'created') headingRef.current?.focus();
  }, [status]);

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
    </Screen>
  );
}
