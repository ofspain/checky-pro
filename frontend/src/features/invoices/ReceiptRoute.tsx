import type { ReactElement } from 'react';
import { Navigate } from 'react-router';
import { HOME_PATH } from '../../app/routes';
import { useCanSeeInvoices } from '../../auth/roles';
import { ReceiptScreen } from './ReceiptScreen';

/** T114 D6. A receipt is MERCHANT's, as its invoice is (`InvoiceDetailRoute`); anyone else is sent home. */
export function ReceiptRoute(): ReactElement {
  return useCanSeeInvoices() ? <ReceiptScreen /> : <Navigate to={`/${HOME_PATH}`} replace />;
}
