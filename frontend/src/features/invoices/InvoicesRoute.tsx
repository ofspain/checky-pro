import type { ReactElement } from 'react';
import { Navigate } from 'react-router';
import { HOME_PATH } from '../../app/routes';
import { useCanSeeInvoices } from '../../auth/roles';
import { InvoicesScreen } from './InvoicesScreen';

/** T98 D1. Invoices are MERCHANT's (`payments.yaml`: every operation is `[MERCHANT]`; ADMIN and USER answer 403,
 * measured). Anyone else is sent home, as `AdminRoute` does; the server refuses them anyway. */
export function InvoicesRoute(): ReactElement {
  return useCanSeeInvoices() ? <InvoicesScreen /> : <Navigate to={`/${HOME_PATH}`} replace />;
}
