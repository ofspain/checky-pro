import { useEffect, useRef, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useLocation } from 'react-router';
import { HOME_PATH } from '../../app/routes';
import { Heading, Screen } from '../../app/ui';
import { canSeeAdminArea, currentRoles, hasRole } from '../../auth/roles';
import { HeldPayments } from './HeldPayments';

/** 2026-12-26 (owner): the hold queue. COMPLIANCE decides, ADMIN reads; anyone else is sent home, as AdminRoute does. */
export function HeldPaymentsRoute(): ReactElement {
  useLocation();
  return canSeeAdminArea(currentRoles()) ? <HeldPaymentsScreen /> : <Navigate to={`/${HOME_PATH}`} replace />;
}

function HeldPaymentsScreen(): ReactElement {
  const { t } = useTranslation();
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);
  return (
    <Screen>
      <Heading ref={headingRef}>{t('heldPayments.heading')}</Heading>
      <HeldPayments canDecide={hasRole(currentRoles(), 'COMPLIANCE')} />
    </Screen>
  );
}
