import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Heading, Screen, Text } from '../../app/ui';

/**
 * The admin area (R27, task 81): the home every admin operation (tasks 82 onward) will be added to.
 *
 * A shell today, deliberately. It fetches nothing and names no operation, because each operation arrives with
 * its own task and its own role-matrix test. It is reached only through `AdminRoute`, which decides before this
 * mounts, so it never renders for a visitor who may not see it. Focus goes to the heading on arrival, as on
 * `HomeScreen`, so a screen reader announces where the visitor is.
 */
export function AdminScreen() {
  const { t } = useTranslation();
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <Screen>
      <Heading ref={headingRef}>{t('admin.heading')}</Heading>
      <Text>{t('admin.explanation')}</Text>
    </Screen>
  );
}
