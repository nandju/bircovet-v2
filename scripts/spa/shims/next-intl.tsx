import { IntlProvider } from "use-intl";
import messages from "@/messages/fr.json";
export { useTranslations, useLocale, useFormatter, useNow, useTimeZone, useMessages } from "use-intl";
export function NextIntlClientProvider({ children }: { children: React.ReactNode }) {
  return <IntlProvider locale="fr" messages={messages} timeZone="Africa/Abidjan" onError={() => undefined}>{children}</IntlProvider>;
}
