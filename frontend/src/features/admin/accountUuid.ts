/**
 * The account-ID rule both admin surfaces apply before sending anything (T82; shared since T85 D3).
 *
 * RFC 4122 UUID: 8-4-4-4-12 hex, version nibble 1-8, variant 8/9/a/b. Case-insensitive. Trimming happens before the
 * test, but the pattern itself accepts no whitespace. The server is the authority; this only refuses what it would
 * answer with a 500 (OQ-T82-3).
 */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_RE.test(value.trim());
}
