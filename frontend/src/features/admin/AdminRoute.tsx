import type { ReactElement } from 'react';
import { Navigate } from 'react-router';
import { HOME_PATH } from '../../app/routes';
import { useCanSeeAdminArea } from '../../auth/roles';
import { AdminScreen } from './AdminScreen';

/**
 * `/app/admin`'s element: the admin screen for ADMIN and COMPLIANCE, home for everyone else (R27, task 81).
 *
 * **HOME, NOT A NOT-FOUND.** A page saying "not for you" would confirm the area exists, and R27 says other roles
 * do not see it. Home is where a signed-in visitor with nowhere better to be already lands.
 *
 * **ABSOLUTE.** `` `/${HOME_PATH}` ``, as every link in the tree writes it. A relative `'home'` resolves against
 * THIS route and lands on `/app/admin/home`: measured at T81 phase 4, a 404.
 *
 * The decision is made here, before `AdminScreen` mounts, so the screen is never rendered and then removed.
 */
export function AdminRoute(): ReactElement {
  return useCanSeeAdminArea() ? <AdminScreen /> : <Navigate to={`/${HOME_PATH}`} replace />;
}
