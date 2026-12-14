import type { ReactElement } from 'react';
import { Navigate } from 'react-router';
import { HOME_PATH } from '../../app/routes';
import { useCanSeeInvoices } from '../../auth/roles';
import { InvoiceDetailScreen } from './InvoiceDetailScreen';

/** T100 D1. One invoice is MERCHANT's, as the list is (`InvoicesRoute`); anyone else is sent home. */
export function InvoiceDetailRoute(): ReactElement {
  return useCanSeeInvoices() ? <InvoiceDetailScreen /> : <Navigate to={`/${HOME_PATH}`} replace />;
}
