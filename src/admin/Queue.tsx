import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, Megaphone, Phone, Plus, RefreshCw, UserX, XCircle, CheckCircle2, PhoneCall } from 'lucide-react';
import { api, type Doctor } from '../api';
import { errorText, useLang } from '../i18n';
import { Alert, DoctorAvatar, Spinner, StatusBadge } from '../components/ui';

type B = {
  id: string; code: string; serial: number; patient_name: string; phone: string; age: number | null; gender: string; problem: string;
  source: string; status: string; estimated_time: string;
};
type Row = { doctor: Doctor; active: boolean; sitting: boolean; leave: boolean; now_serving: number | null; counts: Record<string, number>; bookings: B[] };

const shift = (date: string, n: number) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export default function Queue() {
  const { t, n, f, time, dateLabel } = useLang();
  const [date, setDate] = useState('');
  const [today, setToday] = useState('');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [docId, setDocId] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState('');
  const [walk, setWalk] = useState({ name: '', phone: '', age: '' });
  const [showWalk, setShowWalk] = useState(false);
  const [filter, setFilter] = useState<'all' | 'waiting' | 'done'>('all');

  const load = useCallback(async () => {
    try {
      const r = await api<{ date: string; today: string; doctors: Row[] }>(`/admin/day${date ? `?date=${date}` : ''}`, { admin: true });
      setRows(r.doctors);
      setToday(r.today);
      if (!date) setDate(r.date);
      setDocId((cur) => (cur && r.doctors.some((d) => d.doctor.id === cur) ? cur : (r.doctors.find((d) => d.sitting) ?? r.doctors[0])?.doctor.id ?? ''));
      setError('');
    } catch (e) {
      setError((e as { code: string }).code);
    }
  }, [date]);

  useEffect(() => {
    load();
    const id = setInterval(load, 15_000);
    return () => clearInterval(id);
  }, [load]);

  const row = rows?.find((r) => r.doctor.id === docId);

  const act = async (fn: () => Promise<unknown>, msg?: string) => {
    setBusy(true);
    try {
      await fn();
      if (msg) {
        setFlash(msg);
        setTimeout(() => setFlash(''), 3500);
      }
      await load();
    } catch (e) {
      setError((e as { code: string }).code);
    } finally {
      setBusy(false);
    }
  };

  const callNext = () =>
    act(async () => {
      const r = await api<{ called: { serial: number; patient_name: string } | null }>('/admin/next', { method: 'POST', admin: true, body: { doctor_id: docId, date } });
      setFlash(r.called ? t(`Called #${r.called.serial} — ${r.called.patient_name}`, `#${n(r.called.serial)} ডাকা হয়েছে — ${r.called.patient_name}`) : t('No one is waiting.', 'আর কেউ অপেক্ষায় নেই।'));
      setTimeout(() => setFlash(''), 3500);
    });

  const setStatus = (b: B, status: string) => act(() => api(`/admin/bookings/${b.id}/status`, { method: 'POST', admin: true, body: { status } }));

  const addWalkIn = (e: FormEvent) => {
    e.preventDefault();
    act(async () => {
      const r = await api<{ booking: { serial: number } }>('/admin/bookings', { method: 'POST', admin: true, body: { doctor_id: docId, date, ...walk } });
      setWalk({ name: '', phone: '', age: '' });
      setShowWalk(false);
      setFlash(t(`Added — serial #${r.booking.serial}`, `যোগ হয়েছে — সিরিয়াল #${n(r.booking.serial)}`));
      setTimeout(() => setFlash(''), 3500);
    });
  };

  if (!rows) return error ? <Alert>{errorText(error, t)}</Alert> : <Spinner label={t('Loading…', 'লোড হচ্ছে…')} />;

  const list = (row?.bookings ?? []).filter((b) => (filter === 'all' ? true : filter === 'waiting' ? b.status === 'waiting' || b.status === 'called' : ['done', 'absent', 'cancelled'].includes(b.status)));
  const current = row?.bookings.find((b) => b.status === 'called');
  const nextUp = row?.bookings.find((b) => b.status === 'waiting');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn-ghost px-2.5" onClick={() => setDate(shift(date, -1))} aria-label={t('Previous day', 'আগের দিন')}><ChevronLeft className="w-5 h-5" /></button>
        <input type="date" className="input w-auto font-num" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        <button className="btn-ghost px-2.5" onClick={() => setDate(shift(date, 1))} aria-label={t('Next day', 'পরের দিন')}><ChevronRight className="w-5 h-5" /></button>
        {date !== today && <button className="btn-ghost" onClick={() => setDate(today)}>{t('Today', 'আজ')}</button>}
        <span className="font-semibold text-slate-700 ml-1">{date && dateLabel(date)}</span>
        <button className="btn-ghost ml-auto" onClick={load} aria-label={t('Refresh', 'রিফ্রেশ')}><RefreshCw className="w-4 h-4" /></button>
      </div>

      {error && <Alert>{errorText(error, t)}</Alert>}

      <div className="flex gap-2 overflow-x-auto pb-1">
        {rows.map((r) => (
          <button
            key={r.doctor.id}
            onClick={() => setDocId(r.doctor.id)}
            className={`shrink-0 text-left rounded-xl border px-3.5 py-2.5 transition ${r.doctor.id === docId ? 'bg-brand-700 border-brand-700 text-white' : 'bg-white border-slate-200 hover:border-brand-500'}`}
          >
            <div className="font-semibold text-sm">{f(r.doctor, 'name')}</div>
            <div className={`text-xs ${r.doctor.id === docId ? 'text-brand-100' : 'text-slate-500'}`}>
              {r.leave ? t('On leave', 'ছুটি') : !r.sitting ? t('Not sitting', 'বসবেন না') : t(`${r.counts.waiting} waiting · ${r.counts.done} seen`, `${n(r.counts.waiting)} অপেক্ষায় · ${n(r.counts.done)} দেখা শেষ`)}
            </div>
          </button>
        ))}
      </div>

      {row && (
        <>
          <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
            <div className="card p-5 flex flex-col sm:flex-row gap-5 items-center">
              <div className="text-center sm:w-44">
                <div className="text-sm font-semibold text-slate-500">{t('In the room now', 'এখন রুমে')}</div>
                <div className="text-7xl font-extrabold font-num text-brand-800 leading-none mt-1">{row.now_serving !== null ? n(row.now_serving) : '—'}</div>
                {current && <div className="text-sm text-slate-600 mt-1 truncate">{current.patient_name}</div>}
              </div>
              <div className="flex-1 w-full space-y-3">
                <button className="btn-primary w-full py-4 text-lg ring-pulse" onClick={callNext} disabled={busy || (!nextUp && !current)}>
                  <Megaphone className="w-6 h-6" />
                  {nextUp ? t(`Call next — #${nextUp.serial}`, `পরবর্তী রোগী ডাকুন — #${n(nextUp.serial)}`) : current ? t('Finish current patient', 'বর্তমান রোগী শেষ') : t('No one waiting', 'কেউ অপেক্ষায় নেই')}
                </button>
                {current && (
                  <button className="btn-ghost w-full" onClick={() => setStatus(current, 'absent')} disabled={busy}>
                    <UserX className="w-4 h-4" />{t(`#${current.serial} did not come`, `#${n(current.serial)} আসেননি`)}
                  </button>
                )}
                {flash && <Alert kind="success">{flash}</Alert>}
              </div>
            </div>
            <div className="card p-5 grid grid-cols-3 gap-3 text-center content-center">
              {[
                ['waiting', t('Waiting', 'অপেক্ষায়'), 'text-amber-600'],
                ['done', t('Seen', 'দেখা শেষ'), 'text-emerald-600'],
                ['absent', t('Absent', 'আসেননি'), 'text-rose-600'],
              ].map(([k, label, cls]) => (
                <div key={k} className="rounded-xl bg-slate-50 py-3">
                  <div className={`text-3xl font-bold font-num ${cls}`}>{n(row.counts[k] ?? 0)}</div>
                  <div className="text-xs text-slate-500">{label}</div>
                </div>
              ))}
              <div className="col-span-3 text-sm text-slate-500">
                {t('Fee collected (seen × fee):', 'ফি আদায় (দেখা শেষ × ফি):')} <b className="text-slate-800">৳{n((row.counts.done ?? 0) * row.doctor.fee)}</b>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex flex-wrap items-center gap-2 p-4 border-b border-slate-100">
              <DoctorAvatar id={row.doctor.id} name={f(row.doctor, 'name')} />
              <div className="mr-auto">
                <div className="font-bold text-brand-900">{f(row.doctor, 'name')}</div>
                <div className="text-sm text-slate-500">{t('Starts', 'শুরু')} {time(row.doctor.start_time)} · {t('Room', 'রুম')} {n(row.doctor.room)} · {t('Limit', 'সীমা')} {n(row.doctor.daily_limit)}</div>
              </div>
              <div className="inline-flex rounded-xl bg-slate-100 p-1 text-sm font-semibold">
                {(['all', 'waiting', 'done'] as const).map((k) => (
                  <button key={k} onClick={() => setFilter(k)} className={`px-3 py-1.5 rounded-lg ${filter === k ? 'bg-white shadow-sm text-brand-800' : 'text-slate-500'}`}>
                    {{ all: t('All', 'সব'), waiting: t('Waiting', 'অপেক্ষায়'), done: t('Finished', 'শেষ') }[k]}
                  </button>
                ))}
              </div>
              <button className="btn-primary" onClick={() => setShowWalk((v) => !v)}><Plus className="w-4 h-4" />{t('Walk-in patient', 'কাউন্টারে নতুন রোগী')}</button>
            </div>

            {showWalk && (
              <form onSubmit={addWalkIn} className="p-4 border-b border-slate-100 bg-brand-50/50 grid gap-3 sm:grid-cols-[2fr_1.5fr_0.7fr_auto] items-end">
                <div><label className="label" htmlFor="w-name">{t('Name', 'নাম')} *</label><input id="w-name" className="input" required minLength={2} value={walk.name} onChange={(e) => setWalk({ ...walk, name: e.target.value })} /></div>
                <div><label className="label" htmlFor="w-phone">{t('Mobile', 'মোবাইল')}</label><input id="w-phone" className="input font-num" inputMode="tel" value={walk.phone} onChange={(e) => setWalk({ ...walk, phone: e.target.value })} /></div>
                <div><label className="label" htmlFor="w-age">{t('Age', 'বয়স')}</label><input id="w-age" className="input font-num" inputMode="numeric" value={walk.age} onChange={(e) => setWalk({ ...walk, age: e.target.value })} /></div>
                <button className="btn-primary" disabled={busy}>{t('Give serial', 'সিরিয়াল দিন')}</button>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-slate-500 bg-slate-50">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">#</th>
                    <th className="px-4 py-2.5 font-semibold">{t('Patient', 'রোগী')}</th>
                    <th className="px-4 py-2.5 font-semibold hidden md:table-cell">{t('Problem', 'সমস্যা')}</th>
                    <th className="px-4 py-2.5 font-semibold">{t('Time', 'সময়')}</th>
                    <th className="px-4 py-2.5 font-semibold">{t('Status', 'অবস্থা')}</th>
                    <th className="px-4 py-2.5 font-semibold text-right">{t('Action', 'কাজ')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {list.length === 0 && (
                    <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">{t('No patients here.', 'এখানে কোনো রোগী নেই।')}</td></tr>
                  )}
                  {list.map((b) => (
                    <tr key={b.id} className={b.status === 'called' ? 'bg-teal-50' : ''}>
                      <td className="px-4 py-3 font-num font-bold text-lg text-brand-800">{n(b.serial)}</td>
                      <td className="px-4 py-3">
                        <div className="font-semibold">{b.patient_name}</div>
                        <div className="text-xs text-slate-500 flex flex-wrap gap-x-2">
                          {b.phone && <a href={`tel:${b.phone}`} className="inline-flex items-center gap-1 hover:text-brand-700 font-num"><Phone className="w-3 h-3" />{b.phone}</a>}
                          {b.age && <span>{t(`${b.age} yrs`, `${n(b.age)} বছর`)}</span>}
                          {b.gender && <span>{{ male: t('Male', 'পুরুষ'), female: t('Female', 'নারী'), other: t('Other', 'অন্যান্য') }[b.gender]}</span>}
                          <span className={b.source === 'online' ? 'text-sky-600' : 'text-slate-400'}>{b.source === 'online' ? t('Online', 'অনলাইন') : b.source === 'counter' ? t('Counter', 'কাউন্টার') : t('Demo', 'ডেমো')}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 hidden md:table-cell text-slate-600 max-w-56 truncate">{b.problem || '—'}</td>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-600">{time(b.estimated_time)}</td>
                      <td className="px-4 py-3"><StatusBadge status={b.status} /></td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          {(b.status === 'waiting' || b.status === 'absent') && (
                            <button title={t('Call now', 'এখন ডাকুন')} className="btn-ghost px-2 py-1.5" onClick={() => setStatus(b, 'called')} disabled={busy}><PhoneCall className="w-4 h-4 text-brand-700" /></button>
                          )}
                          {b.status === 'called' && (
                            <button title={t('Seen', 'দেখা শেষ')} className="btn-ghost px-2 py-1.5" onClick={() => setStatus(b, 'done')} disabled={busy}><CheckCircle2 className="w-4 h-4 text-emerald-600" /></button>
                          )}
                          {(b.status === 'waiting' || b.status === 'called') && (
                            <button title={t('Did not come', 'আসেননি')} className="btn-ghost px-2 py-1.5" onClick={() => setStatus(b, 'absent')} disabled={busy}><UserX className="w-4 h-4 text-rose-600" /></button>
                          )}
                          {b.status === 'waiting' && (
                            <button title={t('Cancel serial', 'সিরিয়াল বাতিল')} className="btn-ghost px-2 py-1.5" onClick={() => confirm(t(`Cancel serial #${b.serial}?`, `#${n(b.serial)} সিরিয়াল বাতিল করবেন?`)) && setStatus(b, 'cancelled')} disabled={busy}><XCircle className="w-4 h-4 text-slate-500" /></button>
                          )}
                          {['done', 'cancelled'].includes(b.status) && (
                            <button title={t('Back to waiting', 'আবার অপেক্ষায়')} className="btn-ghost px-2 py-1.5 text-xs" onClick={() => setStatus(b, 'waiting')} disabled={busy}>↺</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
