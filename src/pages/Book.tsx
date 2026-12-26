import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clock, Printer, Radio } from 'lucide-react';
import { api, rememberCode, type BookingView, type PublicDoctor } from '../api';
import { errorText, useLang } from '../i18n';
import { Alert, DoctorAvatar, Spinner } from '../components/ui';

export default function Book() {
  const { doctorId } = useParams();
  const { t, n, f, time, weekday, dateLabel } = useLang();
  const [doctor, setDoctor] = useState<PublicDoctor | null | undefined>(undefined);
  const [date, setDate] = useState('');
  const [form, setForm] = useState({ name: '', phone: '', age: '', gender: '', problem: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<BookingView | null>(null);

  const load = () =>
    api<{ doctors: PublicDoctor[] }>('/doctors')
      .then((r) => {
        const d = r.doctors.find((x) => x.id === doctorId) ?? null;
        setDoctor(d);
        if (d) setDate((cur) => (cur && d.availability.find((a) => a.date === cur)?.remaining ? cur : d.availability.find((a) => a.remaining > 0)?.date ?? ''));
      })
      .catch((e) => {
        setDoctor(null);
        setError(e.code);
      });
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doctorId]);

  const day = useMemo(() => doctor?.availability.find((a) => a.date === date), [doctor, date]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!doctor || !date) return;
    setBusy(true);
    setError('');
    try {
      const r = await api<{ booking: BookingView }>('/book', { method: 'POST', body: { doctor_id: doctor.id, date, ...form } });
      rememberCode(r.booking.code);
      setDone(r.booking);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      const code = (err as { code: string }).code;
      setError(code);
      if (code === 'full' || code === 'chamber_over') load();
    } finally {
      setBusy(false);
    }
  };

  if (doctor === undefined) return <Spinner label={t('Loading…', 'লোড হচ্ছে…')} />;
  if (!doctor)
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center">
        <Alert>{error ? errorText(error, t) : t('Doctor not found.', 'ডাক্তার পাওয়া যায়নি।')}</Alert>
        <Link to="/" className="btn-ghost mt-6">{t('Back to doctors', 'ডাক্তারদের তালিকায় ফিরুন')}</Link>
      </div>
    );

  if (done)
    return (
      <div className="max-w-lg mx-auto px-4 py-10">
        <div className="card overflow-hidden">
          <div className="bg-gradient-to-br from-brand-700 to-teal-600 text-white text-center px-6 py-8">
            <CheckCircle2 className="w-12 h-12 mx-auto" />
            <h1 className="mt-3 text-2xl font-bold">{t('Your serial is confirmed', 'আপনার সিরিয়াল নিশ্চিত হয়েছে')}</h1>
            <div className="mt-5 text-sm uppercase tracking-wider text-brand-50/80">{t('Serial number', 'সিরিয়াল নম্বর')}</div>
            <div className="text-7xl font-extrabold font-num leading-none mt-1">{n(done.serial)}</div>
          </div>
          <dl className="divide-y divide-slate-100 text-sm">
            {[
              [t('Patient', 'রোগী'), done.patient_name],
              [t('Doctor', 'ডাক্তার'), `${f(done.doctor, 'name')} · ${f(done.doctor, 'specialty')}`],
              [t('Date', 'তারিখ'), dateLabel(done.date)],
              [t('Expected time', 'আনুমানিক সময়'), time(done.estimated_time)],
              [t('Room', 'রুম'), n(done.doctor.room)],
              [t('Fee (pay at the clinic)', 'ফি (ক্লিনিকে দেবেন)'), `৳${n(done.doctor.fee)}`],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 px-6 py-3"><dt className="text-slate-500">{k}</dt><dd className="font-semibold text-right">{v}</dd></div>
            ))}
            <div className="flex justify-between items-center gap-4 px-6 py-4 bg-amber-50">
              <dt className="text-amber-800 font-semibold">{t('Serial code — keep it', 'সিরিয়াল কোড — রেখে দিন')}</dt>
              <dd className="font-num text-2xl font-extrabold tracking-[0.2em] text-amber-900">{done.code}</dd>
            </div>
          </dl>
          <p className="px-6 pt-4 text-xs text-slate-500">
            {t(
              'The time is an estimate — it can move earlier or later. Please arrive 15 minutes before and watch your turn live.',
              'সময়টা আনুমানিক — আগে-পরে হতে পারে। ১৫ মিনিট আগে চলে আসুন, আর লাইভ দেখুন আপনার পালা কখন।',
            )}
          </p>
          <div className="p-6 grid gap-3 sm:grid-cols-2 no-print">
            <Link to={`/track?code=${done.code}`} className="btn-primary py-3"><Radio className="w-5 h-5" />{t('Watch my turn live', 'লাইভ দেখুন পালা কখন')}</Link>
            <button onClick={() => window.print()} className="btn-ghost py-3"><Printer className="w-5 h-5" />{t('Print / save', 'প্রিন্ট / সেভ')}</button>
          </div>
        </div>
        <div className="text-center mt-6 no-print">
          <Link to="/" className="text-brand-700 font-semibold hover:underline">{t('Book another serial', 'আরেকটি সিরিয়াল নিন')}</Link>
        </div>
      </div>
    );

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((p) => ({ ...p, [k]: e.target.value }));

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <Link to="/#doctors" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-brand-700"><ArrowLeft className="w-4 h-4" />{t('All doctors', 'সব ডাক্তার')}</Link>

      <div className="card p-5 mt-4 flex gap-4 items-center">
        <DoctorAvatar id={doctor.id} name={f(doctor, 'name')} photo={doctor.photo_url} size="lg" />
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-brand-900">{f(doctor, 'name')}</h1>
          <div className="text-brand-700 font-semibold">{f(doctor, 'specialty')}</div>
          <div className="text-sm text-slate-500">{doctor.degrees} · {t('Fee', 'ফি')} ৳{n(doctor.fee)} · {t('Room', 'রুম')} {n(doctor.room)}</div>
        </div>
      </div>

      <form onSubmit={submit} className="card p-5 md:p-6 mt-5 space-y-6">
        <fieldset>
          <legend className="font-bold text-lg text-brand-900">{t('1. Choose a day', '১. দিন বেছে নিন')}</legend>
          <div className="mt-3 flex gap-2 overflow-x-auto pb-2 -mx-1 px-1">
            {doctor.availability.map((a) => {
              const disabled = a.remaining <= 0;
              const sel = a.date === date;
              const [, , dd] = a.date.split('-');
              return (
                <button
                  type="button"
                  key={a.date}
                  disabled={disabled}
                  onClick={() => setDate(a.date)}
                  aria-pressed={sel}
                  className={`shrink-0 w-20 rounded-xl border px-2 py-2.5 text-center transition ${
                    sel ? 'border-brand-700 bg-brand-700 text-white shadow' : disabled ? 'border-slate-100 bg-slate-50 text-slate-300' : 'border-slate-200 bg-white hover:border-brand-500'
                  }`}
                >
                  <div className="text-xs font-semibold">{weekday(a.date, true)}</div>
                  <div className="text-xl font-bold font-num">{n(Number(dd))}</div>
                  <div className={`text-[11px] leading-tight ${sel ? 'text-brand-50' : 'text-slate-500'}`}>
                    {a.leave ? t('Leave', 'ছুটি') : !a.sitting ? t('Off', 'বসবেন না') : a.over ? t('Over', 'শেষ') : a.remaining > 0 ? t(`${a.remaining} left`, `${n(a.remaining)}টি বাকি`) : t('Full', 'পূর্ণ')}
                  </div>
                </button>
              );
            })}
          </div>
          {day && day.remaining > 0 && (
            <div className="mt-3 rounded-xl bg-brand-50 border border-brand-100 px-4 py-3 text-sm text-brand-900 flex gap-2">
              <Clock className="w-4 h-4 mt-0.5 shrink-0" />
              <span>
                {dateLabel(day.date)} — {t('your serial will be', 'আপনার সিরিয়াল হবে')} <b>#{n(day.booked + 1)}</b>
                {day.next_time && <>, {t('expected around', 'আনুমানিক')} <b>{time(day.next_time)}</b></>}
              </span>
            </div>
          )}
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="font-bold text-lg text-brand-900">{t('2. Patient details', '২. রোগীর তথ্য')}</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label" htmlFor="name">{t('Patient’s name', 'রোগীর নাম')} *</label>
              <input id="name" className="input" value={form.name} onChange={set('name')} required minLength={2} maxLength={60} autoComplete="name" />
            </div>
            <div>
              <label className="label" htmlFor="phone">{t('Mobile number', 'মোবাইল নম্বর')} *</label>
              <input id="phone" className="input font-num" value={form.phone} onChange={set('phone')} required inputMode="tel" placeholder="01XXXXXXXXX" autoComplete="tel" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="age">{t('Age', 'বয়স')}</label>
                <input id="age" className="input font-num" value={form.age} onChange={set('age')} inputMode="numeric" maxLength={3} />
              </div>
              <div>
                <label className="label" htmlFor="gender">{t('Gender', 'লিঙ্গ')}</label>
                <select id="gender" className="input" value={form.gender} onChange={set('gender')}>
                  <option value="">—</option>
                  <option value="female">{t('Female', 'নারী')}</option>
                  <option value="male">{t('Male', 'পুরুষ')}</option>
                  <option value="other">{t('Other', 'অন্যান্য')}</option>
                </select>
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="problem">{t('Problem (optional)', 'সমস্যা (ইচ্ছা হলে লিখুন)')}</label>
              <input id="problem" className="input" value={form.problem} onChange={set('problem')} maxLength={200} placeholder={t('e.g. fever for 3 days', 'যেমন ৩ দিন ধরে জ্বর')} />
            </div>
          </div>
        </fieldset>

        {error && <Alert>{errorText(error, t)}</Alert>}
        <button className="btn-primary w-full py-3.5 text-lg" disabled={busy || !day || day.remaining <= 0}>
          {busy ? t('Booking…', 'সিরিয়াল নেওয়া হচ্ছে…') : t('Confirm serial', 'সিরিয়াল নিশ্চিত করুন')}
        </button>
        <p className="text-xs text-slate-500 text-center">{t('No payment now — pay the fee at the clinic.', 'এখন কোনো টাকা লাগবে না — ফি ক্লিনিকে দেবেন।')}</p>
      </form>
    </div>
  );
}
