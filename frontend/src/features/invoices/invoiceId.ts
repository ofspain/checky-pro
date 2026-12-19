import { isValidUuid } from '../admin/accountUuid';

/**
 * T103 D2 - the one check for an invoice id, shared by the list (which links only to an id that passes) and the detail
 * screen (which sends nothing for one that fails). `isValidUuid` trims before it tests, so a padded id would pass it
 * alone; the first clause refuses that. An id that fails could resolve outside the invoices area when built into a
 * path (`../admin` resolves to `/admin`, measured in T103 Phase 0).
 */
export function isInvoiceId(id: string): boolean {
  return id === id.trim() && isValidUuid(id);
}
