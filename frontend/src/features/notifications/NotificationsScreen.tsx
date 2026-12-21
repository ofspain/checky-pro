import { Fragment, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { createNotificationsApi } from '../../api/client';
import { EntryList, Heading, Screen, StatusRegion, Text, Timestamp } from '../../app/ui';
import { tabSessionBoundary } from '../../auth/tabSession';
import { type InAppNotification, openNotificationStream, readNotification, reconnectDelay } from './notificationStream';

type UnreadRead = { kind: 'loading' } | { kind: 'loaded' } | { kind: 'failed' } | { kind: 'signedOut' };
/** The stream's state, apart from the unread list's (T124 D3). */
type Live = 'live' | 'reconnecting' | 'stopped';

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
 * time, until a reopened stream answers 200 (OQ-T124-1/2 a). A 401 stops it. Leaving the screen cancels everything.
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
    const listed = (list: InAppNotification[], id: string) => list.some((item) => item.notificationUuid === id);
    void createNotificationsApi(tabSessionBoundary(navigate)).GET('/notifications/unread').then(({ data, response }) => {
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
      // An arrival may have landed first: it stays on top, and the unread list follows without repeating it.
      setItems((shown) => [...shown, ...unread.filter((item) => !listed(shown, item.notificationUuid))]);
      setRead({ kind: 'loaded' });
    }, () => {
      if (current) setRead({ kind: 'failed' });
    });
    const arrive = (arrived: InAppNotification) => {
      if (!current) return;
      setItems((shown) => (listed(shown, arrived.notificationUuid) ? shown : [arrived, ...shown]));
    };
    const opened = () => {
      if (!current) return;
      attempt = 0;
      setLive('live');
    };
    // A reopen is scheduled only once the previous open has ended, so no two streams are ever open (D3).
    const connect = () => {
      controller = new AbortController();
      void openNotificationStream(arrive, controller.signal, opened).then((end) => {
        if (!current || end === 'aborted') return;
        if (end === 'unauthorized') {
          setLive('stopped');
          return;
        }
        setLive('reconnecting');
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
        {live === 'stopped' ? <Text>{t('notifications.stopped')}</Text> : null}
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
