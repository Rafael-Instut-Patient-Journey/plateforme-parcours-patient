import { ChevronDown } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";

import { changeLanguage, currentLanguage, LANGUAGES, type Language } from "../../i18n";

/** Picks the interface's language. Each language is named in itself, so anyone can find theirs. */
export function LanguageSwitcher() {
  const { t } = useTranslation();
  const id = useId();

  return (
    <div className="relative shrink-0">
      <label className="sr-only" htmlFor={id}>
        {t("shell.language")}
      </label>
      <select
        id={id}
        className="h-11 w-auto max-w-32 cursor-pointer appearance-none truncate rounded-lg border border-transparent bg-transparent pr-8 pl-2 text-sm text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:max-w-none sm:pl-3"
        value={currentLanguage()}
        onChange={(event) => changeLanguage(event.target.value as Language)}
      >
        {Object.entries(LANGUAGES).map(([code, { name }]) => (
          <option key={code} value={code} lang={code}>
            {name}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
    </div>
  );
}
