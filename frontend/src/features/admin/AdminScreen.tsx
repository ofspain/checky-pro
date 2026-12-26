import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Heading, Screen, Text, TextLink } from '../../app/ui';
import { HELD_PAYMENTS_PATH, MERCHANT_REQUESTS_PATH } from '../../app/routes';
import { currentRoles, hasRole } from '../../auth/roles';
import { AccountLookup } from './AccountLookup';
import { RoleCatalogue } from './RoleCatalogue';
import { ComplianceAccountActions } from './ComplianceAccountActions';
import { AuditLog } from './AuditLog';

/**
 * The admin area (R27, task 81): the home every admin operation (tasks 82 onward) will be added to.
 *
 * It is reached only through `AdminRoute`, which decides before this mounts, so it never renders for a visitor
 * who may not see the shell at all. ADMIN gets the account lookup and the actions on the account it shows (T82-T85).
 * COMPLIANCE, which may not look accounts up (D-033), gets an ID-only action form instead (T85, the owner's decision
 * on OQ-T84-4); holding both roles gets ADMIN's surface. Focus goes to the heading on arrival, as on `HomeScreen`,
 * so a screen reader announces where the visitor is.
 */
export function AdminScreen() {
  const { t } = useTranslation();
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const isAdmin = hasRole(currentRoles(), 'ADMIN');
  // T85 D1 (owner's decision on OQ-T84-4): COMPLIANCE acts by ID, without the lookup. ADMIN wins when both are held.
  const isCompliance = !isAdmin && hasRole(currentRoles(), 'COMPLIANCE');

  return (
    <Screen>
      <Heading ref={headingRef}>{t('admin.heading')}</Heading>
      <Text>{t('admin.explanation')}</Text>
      {/* 2026-12-24 (owner): the pending merchant requests have their own screen. ADMIN only, as the grant is. */}
      {isAdmin ? <TextLink to={`/${MERCHANT_REQUESTS_PATH}`}>{t('merchantRequests.link')}</TextLink> : null}
      {/* 2026-12-26 (owner): the hold queue. COMPLIANCE decides there; ADMIN reads it. */}
      {isAdmin || isCompliance ? <TextLink to={`/${HELD_PAYMENTS_PATH}`}>{t('heldPayments.link')}</TextLink> : null}
      {isAdmin ? <AccountLookup /> : null}
      {/* T93 D1. The role catalogue: after the lookup, ADMIN only. */}
      {isAdmin ? <RoleCatalogue /> : null}
      {isCompliance ? <ComplianceAccountActions /> : null}
      {/* T97 D1. The audit trail: the one read both roles hold (R27; owner, OQ-T97-1: filter included). */}
      {isAdmin || isCompliance ? <AuditLog /> : null}
    </Screen>
  );
}
