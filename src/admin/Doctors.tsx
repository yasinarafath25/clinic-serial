import { useEffect, useState, type FormEvent } from 'react';
import { Pencil, Plus, X } from 'lucide-react';
import { api, type Doctor } from '../api';
import { errorText, useLang } from '../i18n';
import { Alert, DoctorAvatar, Spinner } from '../components/ui';

type AdminDoctor = Doctor & { active: boolean; sort: number };
const EMPTY: Omit<AdminDoctor, 'id'> = {
  name_bn: '', name_en: '', specialty_bn: '', specialty_en: '', degrees: '', photo_url: '', fee: 500, days: [0, 1, 2, 3, 4, 6],
  start_time: '17:00', minutes_per_patient: 10, daily_limit: 30, room: '', active: true, sort: 0,
};

export default function Doctors() {
  const { t, n, f, time, weekday } = useLang();
  const [list, setList] = useState<AdminDoctor[] | null>(null);
  const [edit, setEdit] = useState<(Omit<AdminDoctor, 'id'> & { id?: string }) | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => api<{ doctors: AdminDoctor[] }>('/admin/doctors', { admin: true }).then((r) => setList(r.doctors)).catch((e) => setError(e.code));
  useEffect(() => {
    load();
  }, []);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!edit) return;
    setBusy(true);
    setError('');
    try {
      const { id, ...body } = edit;
      await api(id ? `/admin/doctors/${id}` : '/admin/doctors', { method: id ? 'PUT' : 'POST', admin: true, body });
      setEdit(null);
      await load();
    } catch (err) {
      setError((err as { code: string }).code);
    } finally {
      setBusy(false);
    }
  };

  const dayName = (d: number) => weekday(`2026-01-${String(4 + d).padStart(2, '0')}`, true);
  const field = (k: keyof typeof EMPTY, label: string, opts: { type?: string; required?: boolean; num?: boolean; placeholder?: string } = {}) => (
    <div>
      <label className="label" htmlFor={`d-${k}`}>{label}{opts.required && ' *'}</label>
      <input
        id={`d-${k}`}
        className={`input ${opts.num ? 'font-num' : ''}`}
        type={opts.type || 'text'}
        required={opts.required}
        placeholder={opts.placeholder}
        value={String(edit?.[k] ?? '')}
        onChange={(e) => setEdit((p) => p && { ...p, [k]: opts.num ? Number(e.target.value) : e.target.value })}
      />
    </div>
  );

  if (!list) return error ? <Alert>{errorText(error, t)}</Alert> : <Spinner />;

  return (
    <div className="space-y-5">
      <div className="flex items-center">
        <h1 className="text-xl font-bold text-brand-900">{t('Doctors', 'ডাক্তার')}</h1>
        <button className="btn-primary ml-auto" onClick={() => { setError(''); setEdit({ ...EMPTY }); }}><Plus className="w-4 h-4" />{t('Add doctor', 'ডাক্তার যোগ করুন')}</button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {list.map((d) => (
          <div key={d.id} className={`card p-4 flex gap-4 ${d.active ? '' : 'opacity-60'}`}>
            <DoctorAvatar id={d.id} name={f(d, 'name')} photo={d.photo_url} />
            <div className="flex-1 min-w-0 text-sm">
              <div className="font-bold text-brand-900">{f(d, 'name')} {!d.active && <span className="text-xs text-rose-600">({t('hidden', 'লুকানো')})</span>}</div>
              <div className="text-brand-700">{f(d, 'specialty')}</div>
              <div className="text-slate-500 mt-1">{d.days.map(dayName).join(', ')} · {time(d.start_time)}</div>
              <div className="text-slate-500">
                ৳{n(d.fee)} · {t(`${d.minutes_per_patient} min each`, `জনপ্রতি ${n(d.minutes_per_patient)} মিনিট`)} · {t(`max ${d.daily_limit}/day`, `দিনে সর্বোচ্চ ${n(d.daily_limit)}`)} · {t('Room', 'রুম')} {n(d.room)}
              </div>
            </div>
            <button className="btn-ghost px-2.5 self-start" onClick={() => { setError(''); setEdit({ ...d }); }} aria-label={t('Edit', 'এডিট')}><Pencil className="w-4 h-4" /></button>
          </div>
        ))}
      </div>

      {edit && (
        <div className="fixed inset-0 z-50 bg-black/40 grid place-items-center p-4" role="dialog" aria-modal="true">
          <form onSubmit={save} className="card w-full max-w-2xl max-h-[92vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center">
              <h2 className="text-lg font-bold text-brand-900">{edit.id ? t('Edit doctor', 'ডাক্তারের তথ্য বদলান') : t('Add doctor', 'ডাক্তার যোগ করুন')}</h2>
              <button type="button" className="ml-auto btn-ghost px-2" onClick={() => setEdit(null)} aria-label={t('Close', 'বন্ধ')}><X className="w-4 h-4" /></button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {field('name_bn', t('Name (Bangla)', 'নাম (বাংলা)'), { required: true, placeholder: 'ডা. ...' })}
              {field('name_en', t('Name (English)', 'নাম (ইংরেজি)'), { required: true, placeholder: 'Dr. ...' })}
              {field('specialty_bn', t('Specialty (Bangla)', 'বিশেষজ্ঞ (বাংলা)'), { required: true })}
              {field('specialty_en', t('Specialty (English)', 'বিশেষজ্ঞ (ইংরেজি)'), { required: true })}
              {field('degrees', t('Degrees', 'ডিগ্রি'), { placeholder: 'MBBS, FCPS' })}
              {field('photo_url', t('Photo link (optional)', 'ছবির লিংক (ইচ্ছা হলে)'), { placeholder: 'https://…' })}
              {field('fee', t('Fee (৳)', 'ফি (৳)'), { type: 'number', required: true, num: true })}
              {field('room', t('Room', 'রুম'))}
              {field('start_time', t('Chamber starts', 'চেম্বার শুরু'), { type: 'time', required: true, num: true })}
              {field('minutes_per_patient', t('Minutes per patient', 'জনপ্রতি মিনিট'), { type: 'number', required: true, num: true })}
              {field('daily_limit', t('Max serials per day', 'দিনে সর্বোচ্চ সিরিয়াল'), { type: 'number', required: true, num: true })}
              {field('sort', t('Order on the list', 'তালিকায় ক্রম'), { type: 'number', num: true })}
            </div>
            <fieldset>
              <legend className="label">{t('Days the doctor sits', 'যেসব দিন বসবেন')} *</legend>
              <div className="flex flex-wrap gap-2">
                {[6, 0, 1, 2, 3, 4, 5].map((d) => {
                  const on = edit.days.includes(d);
                  return (
                    <button
                      type="button"
                      key={d}
                      aria-pressed={on}
                      onClick={() => setEdit((p) => p && { ...p, days: on ? p.days.filter((x) => x !== d) : [...p.days, d] })}
                      className={`px-3.5 py-2 rounded-xl border text-sm font-semibold ${on ? 'bg-brand-700 border-brand-700 text-white' : 'bg-white border-slate-200 text-slate-600'}`}
                    >
                      {dayName(d)}
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input type="checkbox" className="w-4 h-4 accent-brand-700" checked={edit.active} onChange={(e) => setEdit((p) => p && { ...p, active: e.target.checked })} />
              {t('Show on the website and take serials', 'ওয়েবসাইটে দেখান ও সিরিয়াল নিন')}
            </label>
            {error && <Alert>{errorText(error, t)}</Alert>}
            <div className="flex gap-3 justify-end">
              <button type="button" className="btn-ghost" onClick={() => setEdit(null)}>{t('Cancel', 'বাতিল')}</button>
              <button className="btn-primary" disabled={busy || edit.days.length === 0}>{busy ? t('Saving…', 'সেভ হচ্ছে…') : t('Save', 'সেভ করুন')}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
