import { createContext, useContext } from 'react';
import { t, type Lang, type TKey } from './i18n';

export const LangContext = createContext<Lang>('en');

export function useT(): (key: TKey) => string {
  const lang = useContext(LangContext);
  return (key: TKey) => t(lang, key);
}
