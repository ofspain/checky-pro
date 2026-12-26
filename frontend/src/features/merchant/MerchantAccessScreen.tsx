import { useEffect, useRef, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Heading, Screen } from '../../app/ui';
import { MerchantAccess } from './MerchantAccess';

/** 2026-12-24 (owner): where a signed-in user asks for merchant access. */
export function MerchantAccessScreen(): ReactElement {
  const { t } = useTranslation();
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);
  return (
    <Screen>
      <Heading ref={headingRef}>{t('merchantAccess.heading')}</Heading>
      <MerchantAccess />
    </Screen>
  );
}
