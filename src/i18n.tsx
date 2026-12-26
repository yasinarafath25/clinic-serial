import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type Lang = 'bn' | 'en';
const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
const WEEKDAYS = {
  bn: ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
};
const WEEKDAYS_SHORT = { bn: ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'], en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] };
const MONTHS = {
  bn: ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};

type Ctx = {
  lang: Lang;
  setLang: (l: Lang) => void;
  /** Pick the text for the current language. */
  t: (en: string, bn: string) => string;
  /** Number in the current language's digits. */
  n: (v: number | string | null | undefined) => string;
  weekday: (date: string, short?: boolean) => string;
  dateLabel: (date: string) => string;
  time: (hhmm: string) => string;
  /** Pick a `_bn` / `_en` field from a record. */
  f: (o: Record<string, unknown>, key: string) => string;
};

const LangContext = createContext<Ctx | null>(null);

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => (localStorage.getItem('clinic_lang') === 'en' ? 'en' : 'bn'));
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const setLang = useCallback((l: Lang) => {
    localStorage.setItem('clinic_lang', l);
    setLangState(l);
  }, []);

  const value = useMemo<Ctx>(() => {
    const n = (v: number | string | null | undefined) => {
      const s = v === null || v === undefined ? '' : String(v);
      return lang === 'bn' ? s.replace(/\d/g, (d) => BN_DIGITS[Number(d)]) : s;
    };
    const day = (date: string) => new Date(`${date}T00:00:00Z`);
    return {
      lang,
      setLang,
      t: (en, bn) => (lang === 'bn' ? bn : en),
      n,
      weekday: (date, short) => (short ? WEEKDAYS_SHORT : WEEKDAYS)[lang][day(date).getUTCDay()],
      dateLabel: (date) => {
        const d = day(date);
        return lang === 'bn'
          ? `${n(d.getUTCDate())} ${MONTHS.bn[d.getUTCMonth()]}, ${WEEKDAYS.bn[d.getUTCDay()]}`
          : `${WEEKDAYS.en[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS.en[d.getUTCMonth()]}`;
      },
      time: (hhmm) => {
        const [h, m] = hhmm.split(':').map(Number);
        const h12 = ((h + 11) % 12) + 1;
        const mm = String(m).padStart(2, '0');
        if (lang === 'en') return `${h12}:${mm} ${h < 12 ? 'AM' : 'PM'}`;
        const part = h < 5 ? 'রাত' : h < 12 ? 'সকাল' : h < 15 ? 'দুপুর' : h < 18 ? 'বিকেল' : h < 20 ? 'সন্ধ্যা' : 'রাত';
        return `${part} ${n(h12)}:${n(mm)}`;
      },
      f: (o, key) => String(o[`${key}_${lang}`] ?? o[`${key}_bn`] ?? ''),
    };
  }, [lang, setLang]);

  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useLang() {
  const c = useContext(LangContext);
  if (!c) throw new Error('useLang outside LangProvider');
  return c;
}

/** Messages for API error codes. */
export const errorText = (code: string, t: Ctx['t']) =>
  ({
    bad_name: t('Please write the patient’s name.', 'রোগীর নাম লিখুন।'),
    bad_phone: t('Please give a valid Bangladeshi mobile number (01XXXXXXXXX).', 'সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)।'),
    bad_date: t('Please choose a valid date.', 'সঠিক তারিখ বেছে নিন।'),
    doctor_not_found: t('Doctor not found.', 'ডাক্তার পাওয়া যায়নি।'),
    doctor_not_sitting: t('The doctor does not sit on this day.', 'এই দিনে ডাক্তার বসেন না।'),
    doctor_on_leave: t('The doctor is on leave on this day.', 'এই দিনে ডাক্তার ছুটিতে আছেন।'),
    chamber_over: t('Today’s chamber time is over. Please choose another day.', 'আজকের চেম্বারের সময় শেষ। অন্য দিন বেছে নিন।'),
    full: t('All serials for this day are taken. Please choose another day.', 'এই দিনের সব সিরিয়াল শেষ। অন্য দিন বেছে নিন।'),
    already_booked: t('This number already has a serial with this doctor on this day.', 'এই নম্বরে এই দিনে এই ডাক্তারের সিরিয়াল আগেই নেওয়া আছে।'),
    too_many: t('Too many serials from this number today.', 'এই নম্বর থেকে আজ অনেকগুলো সিরিয়াল নেওয়া হয়েছে।'),
    try_again: t('Busy right now — please try again.', 'এই মুহূর্তে ব্যস্ত — আবার চেষ্টা করুন।'),
    bad_login: t('Wrong email or password.', 'ইমেইল বা পাসওয়ার্ড ভুল।'),
    bad_input: t('Please fill in all required fields.', 'দরকারি সব ঘর পূরণ করুন।'),
    demo_locked: t('Not available in the demo.', 'ডেমোতে এটা বন্ধ।'),
    weak_password: t('Use at least 8 characters.', 'কমপক্ষে ৮ অক্ষর দিন।'),
    network: t('No connection. Check your internet and try again.', 'সংযোগ নেই। ইন্টারনেট দেখে আবার চেষ্টা করুন।'),
  })[code] ?? t('Something went wrong. Please try again.', 'কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করুন।');
