import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, type Clinic } from './api';
import { useLang } from './i18n';

const ClinicContext = createContext<Clinic | null>(null);

export function ClinicProvider({ children }: { children: ReactNode }) {
  const [clinic, setClinic] = useState<Clinic | null>(null);
  useEffect(() => {
    api<Clinic>('/clinic').then(setClinic).catch(() => setClinic({ settings: {}, today: new Date().toISOString().slice(0, 10), demo: null }));
  }, []);
  return <ClinicContext.Provider value={clinic}>{children}</ClinicContext.Provider>;
}

export function useClinic() {
  return useContext(ClinicContext);
}

/** A clinic setting in the current language (falls back to Bangla). */
export function useSetting() {
  const clinic = useClinic();
  const { lang } = useLang();
  return (key: string) => clinic?.settings[`${key}_${lang}`] || clinic?.settings[`${key}_bn`] || clinic?.settings[key] || '';
}
