'use client';

import { useText } from '../hooks/useText';
import styles from './ConfigTab.module.css';
import { GeneralSettingsPanel } from './GeneralSettingsPanel';
import { SecuritySettingsPanel } from './SecuritySettingsPanel';
import { Tabs, type TabItem } from './Tabs';

export const CONFIG_SECTIONS = ['general', 'security'] as const;
export type ConfigSection = (typeof CONFIG_SECTIONS)[number];

interface ConfigTabProps {
  section: ConfigSection;
  onSectionChange: (section: ConfigSection) => void;
}

export function ConfigTab({ section, onSectionChange }: ConfigTabProps) {
  const t = useText();
  const items: TabItem<ConfigSection>[] = CONFIG_SECTIONS.map((value) => ({
    value,
    label: t(`backupConfig.config.sections.${value}`),
  }));

  return (
    <div className={styles.config}>
      <div className={styles.head}>
        <Tabs
          variant="pill"
          items={items}
          value={section}
          label={t('backupConfig.config.sections.aria')}
          idPrefix="config-section"
          onChange={onSectionChange}
        />
        <p className={styles.note}>{t('backupConfig.config.note')}</p>
      </div>

      <div role="tabpanel" id={`config-section-panel-${section}`} aria-labelledby={`config-section-tab-${section}`}>
        {section === 'general' ? <GeneralSettingsPanel /> : <SecuritySettingsPanel />}
      </div>
    </div>
  );
}