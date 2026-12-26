import { useEffect, useRef, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router';
import { HOME_PATH } from '../../app/routes';
import { Heading, Screen } from '../../app/ui';
import { useLocation } from 'react-router';
import { currentRoles, hasRole } from '../../auth/roles';
import { MerchantRequests } from './MerchantRequests';

/** 2026-12-24 (owner): ADMIN decides merchant requests here; anyone else is sent home, as AdminRoute does. */
export function MerchantRequestsRoute(): ReactElement {
  useLocation();
  return hasRole(currentRoles(), 'ADMIN') ? <MerchantRequestsScreen /> : <Navigate to={`/${HOME_PATH}`} replace />;
}

function MerchantRequestsScreen(): ReactElement {
  const { t } = useTranslation();
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);
  return (
    <Screen>
      <Heading ref={headingRef}>{t('merchantRequests.heading')}</Heading>
      <MerchantRequests />
    </Screen>
  );
}
