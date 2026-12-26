import type { ReactNode } from 'react';
import { useLang } from '../i18n';

const AVATAR_COLORS = ['from-teal-500 to-emerald-600', 'from-sky-500 to-indigo-600', 'from-rose-500 to-pink-600', 'from-amber-500 to-orange-600', 'from-violet-500 to-purple-600'];

export function DoctorAvatar({ name, photo, id, size = 'md' }: { name: string; photo?: string; id: string; size?: 'md' | 'lg' }) {
  const cls = size === 'lg' ? 'w-20 h-20 text-2xl' : 'w-14 h-14 text-lg';
  if (photo) return <img src={photo} alt={name} className={`${cls} rounded-2xl object-cover shrink-0`} />;
  const initials = name.replace(/^(ডা\.|Dr\.)\s*/, '').replace(/^(মো\.|Md\.)\s*/, '').split(/\s+/).slice(0, 2).map((w) => [...w][0]).join('');
  const color = AVATAR_COLORS[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_COLORS.length];
  return <div className={`${cls} rounded-2xl bg-gradient-to-br ${color} text-white font-bold grid place-items-center shrink-0`} aria-hidden>{initials}</div>;
}

const STATUS_STYLE: Record<string, string> = {
  waiting: 'bg-amber-50 text-amber-700 border-amber-200',
  called: 'bg-teal-50 text-teal-700 border-teal-300',
  done: 'bg-slate-100 text-slate-600 border-slate-200',
  absent: 'bg-rose-50 text-rose-700 border-rose-200',
  cancelled: 'bg-slate-50 text-slate-400 border-slate-200 line-through',
};

export function StatusBadge({ status }: { status: string }) {
  const { t } = useLang();
  const label: Record<string, string> = {
    waiting: t('Waiting', 'অপেক্ষায়'),
    called: t('Now in room', 'ডাকা হয়েছে'),
    done: t('Seen', 'দেখানো শেষ'),
    absent: t('Absent', 'উপস্থিত ছিলেন না'),
    cancelled: t('Cancelled', 'বাতিল'),
  };
  return <span className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${STATUS_STYLE[status] ?? ''}`}>{label[status] ?? status}</span>;
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-12 text-slate-500">
      <span className="w-5 h-5 rounded-full border-2 border-brand-600 border-t-transparent animate-spin" />
      {label}
    </div>
  );
}

export function Alert({ kind = 'error', children }: { kind?: 'error' | 'info' | 'success'; children: ReactNode }) {
  const cls = { error: 'bg-rose-50 border-rose-200 text-rose-800', info: 'bg-sky-50 border-sky-200 text-sky-800', success: 'bg-emerald-50 border-emerald-200 text-emerald-800' }[kind];
  return <div role={kind === 'error' ? 'alert' : 'status'} className={`rounded-xl border px-4 py-3 text-sm ${cls}`}>{children}</div>;
}

export function LangToggle({ dark }: { dark?: boolean }) {
  const { lang, setLang } = useLang();
  return (
    <div className={`inline-flex rounded-full p-0.5 text-sm font-semibold ${dark ? 'bg-white/10' : 'bg-slate-100'}`} role="group" aria-label="Language">
      {(['bn', 'en'] as const).map((l) => (
        <button
          key={l}
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          className={`px-3 py-1 rounded-full transition ${lang === l ? (dark ? 'bg-white text-brand-900' : 'bg-white text-brand-800 shadow-sm') : dark ? 'text-white/80' : 'text-slate-500'}`}
        >
          {l === 'bn' ? 'বাংলা' : 'English'}
        </button>
      ))}
    </div>
  );
}
