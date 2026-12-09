import SettingsGroupPage from './SettingsGroupPage';

/**
 * Which languages the platform offers and which one is the default. This chooses what is offered; it does not translate any text by itself. The
 * default must be one of the enabled languages, so enable a language before making it the default. The platform's timezone and currency are on
 * General Settings.
 */
export default function LocalizationPage() {
  return <SettingsGroupPage group="localization" title="Localization" description="Offered languages and the default. Timezone and currency are under General Settings." />;
}
