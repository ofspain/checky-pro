import { Fragment, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { createNotificationsApi } from '../../api/client';
import { EntryList, Heading, Screen, StatusRegion, Text, Timestamp } from '../../app/ui';
import { tabSessionBoundary } from '../../auth/tabSession';
import { type InAppNotification, openNotificationStream, readNotification, reconnectDelay } from './notificationStream';

type UnreadRead = { kind: 'loading' } | { kind: 'loaded' } | { kind: 'failed' } | { kind: 'signedOut' };
/** The stream's state, apart from the unread list's (T124 D3). */
type Live = 'live' | 'reconnecting';

/** `GET /notifications/unread`'s body: an array of valid notifications, or nothing at all (the whole read fails). */
function readUnread(body: unknown): InAppNotification[] | null {
  if (!Array.isArray(body)) return null;
  const items: InAppNotification[] = [];
  for (const entry of body) {
    const item = readNotification(entry);
    if (item === null) return null;
    items.push(item);
  }
  return items;
}

/**
 * T123 - R35: the account's unread notifications at `/app/notifications`, and each one the stream delivers, on top, as
 * it arrives (D5). The stream runs only while this screen is open (D4, OQ-T123-1 a). An item shows its title, its body
 * only when the body says something the title does not (OQ-T123-2 a), and when it was created.
 *
 * T124 - R35: a dropped stream says "Reconnecting…" and is reopened on `reconnectDelay`'s schedule, one request at a
 * time, until a reopened stream answers 200 (OQ-T124-1/2 a). Leaving the screen cancels everything.
 *
 * T125 - R35: a resume re-reads the unread list, since the stream has no replay. What was missed goes on top, below
 * anything the reopened stream has already delivered, each item once by `notificationUuid` (OQ-T125-1/2 a).
 *
 * T126 - R59: a stream 401 asks the tab's session boundary to renew, and reopens at once with the new token, or the
 * boundary signs the tab out cleanly as for every other 401 (OQ-T126-1/2 a). The token is only ever in the header.
 */
export function NotificationsScreen() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [read, setRead] = useState<UnreadRead>({ kind: 'loading' });
  const [items, setItems] = useState<InAppNotification[]>([]);
  const [live, setLive] = useState<Live>('live');

  useEffect(() => {
    headingRef.current?.focus();
    let current = true;
    let controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempt = 0;
    // T126 D1: set while the open after a renewal is in flight, so a 401 on it backs off instead of renewing again.
    // Only the backoff clears it: an opened stream can end only dropped or aborted, never 401, so every later 401
    // comes from an open that a backoff - which clears it - started (Phase 7: clearing it on open was equivalent).
    let afterRenewal = false;
    const listed = (list: InAppNotification[], id: string) => list.some((item) => item.notificationUuid === id);
    // T125 D1: every read of the unread list - at mount, and on each resume - tracks the ids that arrive on the
    // stream after it was issued. Those stay on top when it lands; its new items go just below them (D2).
    const inFlight = new Set<Set<string>>();
    let dropped = false;
    const readList = () => {
      const arrivedSince = new Set<string>();
      inFlight.add(arrivedSince);
      void createNotificationsApi(tabSessionBoundary(navigate)).GET('/notifications/unread').then(({ data, response }) => {
        inFlight.delete(arrivedSince);
        if (!current) return;
        if (response.status === 401) {
          setRead({ kind: 'signedOut' });
          return;
        }
        const unread = response.status === 200 ? readUnread(data) : null;
        if (unread === null) {
          setRead({ kind: 'failed' });
          return;
        }
        setItems((shown) => {
          let k = 0;
          while (k < shown.length && arrivedSince.has(shown[k]!.notificationUuid)) k += 1;
          const missed = unread.filter((item) => !listed(shown, item.notificationUuid));
          return [...shown.slice(0, k), ...missed, ...shown.slice(k)];
        });
        setRead({ kind: 'loaded' });
      }, () => {
        inFlight.delete(arrivedSince);
        if (current) setRead({ kind: 'failed' });
      });
    };
    readList();
    const arrive = (arrived: InAppNotification) => {
      if (!current) return;
      setItems((shown) => {
        if (listed(shown, arrived.notificationUuid)) return shown;
        for (const arrivedSince of inFlight) arrivedSince.add(arrived.notificationUuid);
        return [arrived, ...shown];
      });
    };
    const opened = () => {
      if (!current) return;
      attempt = 0;
      setLive('live');
      // T125: the stream has no replay, so a resume catches up from the unread list (R35). Every open after the first
      // follows a drop, so the flag is never cleared: it means "not the first open".
      if (dropped) readList();
    };
    // A reopen is scheduled only once the previous open has ended, so no two streams are ever open (D3).
    const connect = () => {
      controller = new AbortController();
      void openNotificationStream(arrive, controller.signal, opened).then((end) => {
        if (!current || end === 'aborted') return;
        dropped = true;
        setLive('reconnecting');
        if (end === 'unauthorized' && !afterRenewal) {
          // T126 (OQ-T126-1 a): the boundary owns renewal - one per tab, shared with every other 401. A rejection
          // has already scheduled its clean re-auth (R22), so there is nothing left for this screen to do.
          void tabSessionBoundary(navigate).renew().then(() => {
            if (!current) return;
            afterRenewal = true;
            connect();
          }, () => undefined);
          return;
        }
        // A drop, or a 401 straight after a renewal (OQ-T126-2 a): back off on the schedule.
        afterRenewal = false;
        timer = setTimeout(connect, reconnectDelay(attempt));
        attempt += 1;
      });
    };
    connect();
    return () => {
      current = false;
      clearTimeout(timer);
      controller.abort();
    };
    // Once, on arrival (D4, D5).
  }, []);

  return (
    <Screen>
      <Heading ref={headingRef}>{t('notifications.heading')}</Heading>
      <StatusRegion>
        {read.kind === 'loading' ? <Text>{t('notifications.loading')}</Text> : null}
        {read.kind === 'failed' ? <Text>{t('notifications.failed')}</Text> : null}
        {read.kind === 'loaded' && items.length === 0 ? <Text>{t('notifications.empty')}</Text> : null}
        {live === 'reconnecting' ? <Text>{t('notifications.reconnecting')}</Text> : null}
      </StatusRegion>
      {items.length > 0 ? (
        <EntryList label={t('notifications.listLabel')}>
          {items.map((item) => (
            <Fragment key={item.notificationUuid}>
              <Text>{item.title}</Text>
              {item.body !== item.title ? <Text>{item.body}</Text> : null}
              <Timestamp value={item.createdAt} locale={i18n.language} />
            </Fragment>
          ))}
        </EntryList>
      ) : null}
    </Screen>
  );
}
