import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api';
import { errorText, useLang } from '../i18n';
import { Alert, Spinner } from '../components/ui';

const FIELDS: [string, string, string, boolean?][] = [
  ['clinic_name_bn', 'Clinic name (Bangla)', 'ক্লিনিকের নাম (বাংলা)'],
  ['clinic_name_en', 'Clinic name (English)', 'ক্লিনিকের নাম (ইংরেজি)'],
  ['tagline_bn', 'Headline (Bangla)', 'শিরোনাম (বাংলা)'],
  ['tagline_en', 'Headline (English)', 'শিরোনাম (ইংরেজি)'],
  ['address_bn', 'Address (Bangla)', 'ঠিকানা (বাংলা)'],
  ['address_en', 'Address (English)', 'ঠিকানা (ইংরেজি)'],
  ['phone', 'Phone', 'ফোন'],
  ['notice_bn', 'Notice for patients (Bangla)', 'রোগীদের জন্য নোটিশ (বাংলা)', true],
  ['notice_en', 'Notice for patients (English)', 'রোগীদের জন্য নোটিশ (ইংরেজি)', true],
];

export default function Settings({ demo }: { demo: boolean }) {
  const { t } = useLang();
  const [values, setValues] = useState<Record<string, string> | null>(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [pw, setPw] = useState({ current: '', next: '' });

  useEffect(() => {
    api<{ settings: Record<string, string> }>('/admin/settings', { admin: true }).then((r) => setValues(r.settings)).catch((e) => setError(e.code));
  }, []);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await api('/admin/settings', { method: 'PUT', admin: true, body: values });
      setMsg(t('Saved. Reload the website to see it.', 'সেভ হয়েছে। ওয়েবসাইট রিফ্রেশ করলে দেখা যাবে।'));
    } catch (err) {
      setError((err as { code: string }).code);
    }
  };

  const changePw = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await api('/admin/password', { method: 'PUT', admin: true, body: pw });
      setPw({ current: '', next: '' });
      setMsg(t('Password changed.', 'পাসওয়ার্ড বদলানো হয়েছে।'));
    } catch (err) {
      setError((err as { code: string }).code);
    }
  };

  if (!values) return error ? <Alert>{errorText(error, t)}</Alert> : <Spinner />;

  return (
    <div className="space-y-6 max-w-3xl">
      <form onSubmit={save} className="card p-6 space-y-4">
        <h1 className="text-xl font-bold text-brand-900">{t('Clinic details', 'ক্লিনিকের তথ্য')}</h1>
        <div className="grid gap-4 sm:grid-cols-2">
          {FIELDS.map(([k, en, bn, wide]) => (
            <div key={k} className={wide ? 'sm:col-span-2' : ''}>
              <label className="label" htmlFor={`s-${k}`}>{t(en, bn)}</label>
              {wide ? (
                <textarea id={`s-${k}`} rows={2} className="input" value={values[k] ?? ''} onChange={(e) => setValues({ ...values, [k]: e.target.value })} />
              ) : (
                <input id={`s-${k}`} className="input" value={values[k] ?? ''} onChange={(e) => setValues({ ...values, [k]: e.target.value })} />
              )}
            </div>
          ))}
        </div>
        <button className="btn-primary">{t('Save', 'সেভ করুন')}</button>
      </form>

      {msg && <Alert kind="success">{msg}</Alert>}
      {error && <Alert>{errorText(error, t)}</Alert>}

      <form onSubmit={changePw} className="card p-6 space-y-4">
        <h2 className="text-lg font-bold text-brand-900">{t('Change password', 'পাসওয়ার্ড বদলান')}</h2>
        {demo ? (
          <p className="text-sm text-slate-500">{t('Not available in the demo.', 'ডেমোতে পাসওয়ার্ড বদলানো বন্ধ।')}</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] items-end">
            <div><label className="label" htmlFor="pw-c">{t('Current password', 'বর্তমান পাসওয়ার্ড')}</label><input id="pw-c" type="password" className="input" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} required /></div>
            <div><label className="label" htmlFor="pw-n">{t('New password', 'নতুন পাসওয়ার্ড')}</label><input id="pw-n" type="password" className="input" autoComplete="new-password" minLength={8} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} required /></div>
            <button className="btn-primary">{t('Change', 'বদলান')}</button>
          </div>
        )}
      </form>
    </div>
  );
}
