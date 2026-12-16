"use client"

import { createContext, useContext } from "react"
import { dictionaries, type Dict, type Lang } from "./index"

// Le fournisseur ne reçoit que la langue : les dictionnaires contiennent des
// fonctions (pluriels), qui ne passent pas du serveur au navigateur.
const LangContext = createContext<Lang>("fr")

export function I18nProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>
}

export function useLang(): Lang {
  return useContext(LangContext)
}

export function useT(): Dict {
  return dictionaries[useContext(LangContext)]
}
