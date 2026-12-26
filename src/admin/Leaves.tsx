import { useEffect, useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { api, type Doctor } from '../api';
import { errorText, useLang } from '../i18n';
import { Alert, Spinner } from '../components/ui';

type Leave = { doctor_id: string; date: string; note: string };

export default function Leaves() {
  const { t, n, f, dateLabel } = useLang();
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [leaves, setLeaves] = useState<Leave[] | null>(null);
  const [form, setForm] = useState({ doctor_id: '', date: '', note: '' });
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const load = () => api<{ leaves: Leave[] }>('/admin/leaves', { admin: true }).then((r) => setLeaves(r.leaves)).catch((e) => setError(e.code));
  useEffect(() => {
    api<{ doctors: Doctor[] }>('/admin/doctors', { admin: true }).then((r) => {
      setDoctors(r.doctors);
      setForm((p) => ({ ...p, doctor_id: r.doctors[0]?.id ?? '' }));
    });
    load();
  }, []);

  const add = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const r = await api<{ affected_bookings: number }>('/admin/leaves', { method: 'POST', admin: true, body: form });
      setMsg(
        r.affected_bookings
          ? t(`Saved. ${r.affected_bookings} patients already have a serial that day — please call them.`, `সেভ হয়েছে। ওই দিনে ${n(r.affected_bookings)} জনের সিরিয়াল আগেই নেওয়া আছে — তাদের ফোন করে জানিয়ে দিন।`)
          : t('Saved.', 'সেভ হয়েছে।'),
      );
      setForm((p) => ({ ...p, date: '', note: '' }));
      load();
    } catch (err) {
      setError((err as { code: string }).code);
    }
  };

  const remove = async (l: Leave) => {
    await api(`/admin/leaves/${l.doctor_id}/${l.date}`, { method: 'DELETE', admin: true });
    load();
  };

  const docName = (id: string) => {
    const d = doctors.find((x) => x.id === id);
    return d ? f(d, 'name') : id;
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <h1 className="text-xl font-bold text-brand-900">{t('Leave days', 'ছুটির দিন')}</h1>
      <p className="text-sm text-slate-600">{t('On a leave day no one can book that doctor online.', 'ছুটির দিনে ওই ডাক্তারের অনলাইন সিরিয়াল বন্ধ থাকবে।')}</p>
      <form onSubmit={add} className="card p-5 grid gap-3 sm:grid-cols-[1.5fr_1fr_1.5fr_auto] items-end">
        <div>
          <label className="label" htmlFor="l-doc">{t('Doctor', 'ডাক্তার')}</label>
          <select id="l-doc" className="input" value={form.doctor_id} onChange={(e) => setForm({ ...form, doctor_id: e.target.value })}>
            {doctors.map((d) => <option key={d.id} value={d.id}>{f(d, 'name')}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="l-date">{t('Date', 'তারিখ')}</label>
          <input id="l-date" type="date" className="input font-num" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="l-note">{t('Note', 'নোট')}</label>
          <input id="l-note" className="input" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder={t('e.g. conference', 'যেমন কনফারেন্স')} />
        </div>
        <button className="btn-primary">{t('Add', 'যোগ করুন')}</button>
      </form>
      {msg && <Alert kind="success">{msg}</Alert>}
      {error && <Alert>{errorText(error, t)}</Alert>}
      {!leaves ? (
        <Spinner />
      ) : leaves.length === 0 ? (
        <div className="text-slate-500 text-sm">{t('No upcoming leave days.', 'সামনে কোনো ছুটি নেই।')}</div>
      ) : (
        <div className="card divide-y divide-slate-100">
          {leaves.map((l) => (
            <div key={`${l.doctor_id}${l.date}`} className="flex items-center gap-3 px-4 py-3 text-sm">
              <div className="font-semibold w-48">{dateLabel(l.date)}</div>
              <div className="flex-1">{docName(l.doctor_id)} {l.note && <span className="text-slate-500">· {l.note}</span>}</div>
              <button className="btn-ghost px-2" onClick={() => remove(l)} aria-label={t('Remove', 'মুছুন')}><Trash2 className="w-4 h-4 text-rose-600" /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
