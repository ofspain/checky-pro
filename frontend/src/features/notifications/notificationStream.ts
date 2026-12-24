import { accessToken } from '../../auth/accessToken';

/**
 * T123 D2 - THE NOTIFICATION STREAM, L6's ONE NAMED EXCEPTION (R59, O7 a; `design.md:85-95`).
 *
 * Every other backend call goes through `@themistra/api-client`. This one cannot: `GET /notifications/stream` is a
 * long-lived Server-Sent Events response, and the native `EventSource` cannot set an `Authorization` header. So it is
 * read here with `fetch`, the in-memory access token in that header, never in the URL. `.oxlintrc.json` lifts its
 * `fetch` ban for this file alone (D3); `EventSource`, `XMLHttpRequest` and `WebSocket` stay banned here too.
 *
 * MEASURED (T123 Phase 0, through the edge): the server sends `event:notification` / `data:{InAppNotification}` with no
 * `id:` and no space after the colon; it holds an idle stream open with no heartbeat and no timeout; and it sends its
 * response headers only with the first event, so `fetch()` itself does not resolve until a notification arrives.
 */

/** One in-app notification, as `contracts/api/notifications.yaml` `InAppNotification` defines it. */
export type InAppNotification = {
  notificationUuid: string;
  category: string;
  title: string;
  body: string;
  link: string | null;
  createdAt: string;
};

const STRINGS = ['notificationUuid', 'category', 'title', 'body', 'createdAt'] as const;

/** A strict reader: the five required strings, and `link` a string, null or absent. Anything else is not shown. */
export function readNotification(value: unknown): InAppNotification | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const item = value as Record<string, unknown>;
  for (const key of STRINGS) if (typeof item[key] !== 'string') return null;
  const { link } = item;
  if (link !== undefined && link !== null && typeof link !== 'string') return null;
  return {
    notificationUuid: item.notificationUuid as string,
    category: item.category as string,
    title: item.title as string,
    body: item.body as string,
    link: (link as string | null | undefined) ?? null,
    createdAt: item.createdAt as string,
  };
}

/**
 * The SSE event-stream parser (WHATWG HTML, "Parsing an event stream"), fed decoded text in arbitrary pieces.
 *
 * Lines end in CRLF, LF or CR. A CR that ends one piece may be the first half of a CRLF in the next, so an LF right
 * after a CR is skipped, wherever it falls. A blank line dispatches. `field:value` takes one optional leading space off the
 * value. A line starting with `:` is a comment, and falls out as an unknown field. `data` lines join with LF. An event with no data is dropped.
 */
export function createEventStreamParser(onEvent: (name: string, data: string) => void) {
  let buffer = '';
  let name = '';
  let data: string[] = [];
  const line = (text: string) => {
    if (text === '') {
      if (data.length > 0) onEvent(name === '' ? 'message' : name, data.join('\n'));
      name = '';
      data = [];
      return;
    }
    // A `:` comment needs no branch: its field is `''`, which is neither `event` nor `data`, so it is ignored below.
    const colon = text.indexOf(':');
    const field = colon === -1 ? text : text.slice(0, colon);
    let value = colon === -1 ? '' : text.slice(colon + 1);
    if (value.startsWith(' ')) value = value.slice(1);
    if (field === 'event') name = value;
    else if (field === 'data') data.push(value);
  };
  // A CR ends its line AT ONCE; if the next character, in this piece or the next, is an LF, that LF is the rest of
  // the same CRLF and is skipped. Holding the CR instead would delay a CR-terminated event until more bytes came.
  let skipLf = false;
  return {
    push(text: string) {
      let start = 0;
      for (let k = 0; k < text.length; k += 1) {
        const c = text[k];
        if (skipLf) {
          skipLf = false;
          if (c === '\n') {
            start = k + 1;
            continue;
          }
        }
        if (c === '\n' || c === '\r') {
          line(buffer + text.slice(start, k));
          buffer = '';
          start = k + 1;
          skipLf = c === '\r';
        }
      }
      buffer += text.slice(start);
    },
  };
}

/** The stream's path, relative: the page's own origin, the edge's `/notifications` route (L9). */
export const NOTIFICATION_STREAM_PATH = '/notifications/stream';

/**
 * Opens the stream and hands each valid `notification` event to `onNotification`, until `signal` aborts it or the
 * server ends it. With no token held, nothing is opened. A non-200, a response with no body, an end or an error
 * leaves it closed: what follows a drop is T124's to decide (D4). The token is read once, here, and kept nowhere.
 */
/**
 * How a stream ended (T124 D1): `aborted` - the screen left; `unauthorized` - a 401, or no token to send, so a retry
 * cannot succeed; `dropped` - anything else (another status, no body, a rejection, a read error, a clean end).
 */
export type StreamEnd = 'aborted' | 'unauthorized' | 'dropped';

/** T124 D2 (OQ-T124-1 a): 1 s, 2 s, 4 s, 8 s, 16 s, then every 30 s. */
export function reconnectDelay(attempt: number): number {
  return Math.min(1000 * 2 ** attempt, 30_000);
}

export async function openNotificationStream(
  onNotification: (notification: InAppNotification) => void,
  signal: AbortSignal,
  onOpen: () => void = () => undefined,
): Promise<StreamEnd> {
  const token = accessToken.current();
  if (token === null) return 'unauthorized';
  try {
    const response = await fetch(NOTIFICATION_STREAM_PATH, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'text/event-stream' },
      signal,
    });
    if (response.status === 401) return 'unauthorized';
    if (response.status !== 200 || response.body === null) return 'dropped';
    // Open (OQ-T124-2 a). Since FU-T124-1 (2026-12-24) the server writes an `:ok` comment on open, so its headers - and
    // this moment - come at once, not with the first notification.
    onOpen();
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    const parser = createEventStreamParser((name, data) => {
      if (name !== 'notification' || signal.aborted) return;
      let parsed: unknown;
      try {
        parsed = JSON.parse(data);
      } catch {
        return;
      }
      const notification = readNotification(parsed);
      if (notification) onNotification(notification);
    });
    for (;;) {
      const { done, value } = await reader.read();
      if (signal.aborted) return 'aborted';
      if (done) return 'dropped';
      parser.push(decoder.decode(value, { stream: true }));
    }
  } catch {
    return signal.aborted ? 'aborted' : 'dropped';
  }
}
