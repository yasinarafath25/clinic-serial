import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BellRing, Clock, RefreshCw, Search, Users } from 'lucide-react';
import { api, myCodes, type TrackedBooking } from '../api';
import { errorText, useLang } from '../i18n';
import { Alert, Spinner, StatusBadge } from '../components/ui';

const toAscii = (s: string) => s.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d))).replace(/[\s-]/g, '');

export default function Track() {
  const { t, n, f, time, dateLabel } = useLang();
  const [params, setParams] = useSearchParams();
  const code = params.get('code') || '';
  const phone = params.get('phone') || '';
  const [query, setQuery] = useState(code || phone);
  const [rows, setRows] = useState<TrackedBooking[] | null>(null);
  const [error, setError] = useState('');
  const [updated, setUpdated] = useState<Date | null>(null);
  const lastCalled = useRef<Set<string>>(new Set());

  const saved = myCodes();
  const effectiveCode = code || (!phone && saved.length === 1 ? saved[0] : '');

  const load = useCallback(async () => {
    const q = effectiveCode ? `code=${encodeURIComponent(effectiveCode)}` : phone ? `phone=${encodeURIComponent(phone)}` : '';
    if (!q) return;
    try {
      const r = await api<{ bookings: TrackedBooking[] }>(`/track?${q}`);
      setRows(r.bookings);
      setError('');
      setUpdated(new Date());
      // Buzz the phone once when the patient's number is called.
      for (const b of r.bookings) {
        if (b.status === 'called' && !lastCalled.current.has(b.code)) {
          lastCalled.current.add(b.code);
          navigator.vibrate?.([300, 150, 300]);
        }
      }
    } catch (e) {
      setError((e as { code: string }).code);
    }
  }, [effectiveCode, phone]);

  useEffect(() => {
    setRows(null);
    load();
    const id = setInterval(load, 20_000);
    return () => clearInterval(id);
  }, [load]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const q = toAscii(query.trim());
    if (!q) return;
    setParams(/^[A-Za-z2-9]{6}$/.test(q) ? { code: q.toUpperCase() } : { phone: q });
  };

  const searching = !!(effectiveCode || phone);

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <h1 className="text-2xl md:text-3xl font-bold text-brand-900">{t('Check my serial', 'আমার সিরিয়াল দেখুন')}</h1>
      <form onSubmit={submit} className="mt-4 flex gap-2">
        <label htmlFor="q" className="sr-only">{t('Serial code or mobile number', 'সিরিয়াল কোড বা মোবাইল নম্বর')}</label>
        <input id="q" className="input text-lg" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('Serial code or mobile number', 'সিরিয়াল কোড বা মোবাইল নম্বর')} autoComplete="off" />
        <button className="btn-primary px-5"><Search className="w-5 h-5" /><span className="hidden sm:inline">{t('Search', 'খুঁজুন')}</span></button>
      </form>

      {!searching && saved.length > 1 && (
        <div className="mt-4 text-sm">
          <div className="text-slate-500 mb-2">{t('Serials booked on this phone:', 'এই ফোন থেকে নেওয়া সিরিয়াল:')}</div>
          <div className="flex flex-wrap gap-2">
            {saved.map((c) => <Link key={c} to={`/track?code=${c}`} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-num font-semibold tracking-widest hover:border-brand-500">{c}</Link>)}
          </div>
        </div>
      )}

      {error && <div className="mt-6"><Alert>{error === 'bad_query' ? t('Enter the 6-letter serial code or the mobile number used to book.', '৬ অক্ষরের সিরিয়াল কোড বা যে মোবাইল নম্বর দিয়ে সিরিয়াল নিয়েছেন সেটা দিন।') : errorText(error, t)}</Alert></div>}
      {searching && rows === null && !error && <Spinner label={t('Looking up…', 'খোঁজা হচ্ছে…')} />}
      {rows && rows.length === 0 && <div className="mt-6"><Alert kind="info">{t('No upcoming serial found.', 'কোনো সিরিয়াল পাওয়া যায়নি।')}</Alert></div>}

      <div className="mt-6 space-y-5">
        {rows?.map((b) => {
          const called = b.status === 'called';
          return (
            <article key={b.code} className={`card overflow-hidden ${called ? 'border-brand-500 ring-4 ring-brand-100' : ''}`}>
              {called && (
                <div className="bg-brand-700 text-white px-5 py-3 font-bold flex items-center gap-2">
                  <BellRing className="w-5 h-5" /> {t(`It's your turn! Please go to room ${b.doctor.room}.`, `আপনার পালা এসেছে! রুম ${n(b.doctor.room)}-এ যান।`)}
                </div>
              )}
              <div className="p-5">
                <div className="flex justify-between gap-3 items-start">
                  <div>
                    <div className="font-bold text-brand-900">{f(b.doctor, 'name')}</div>
                    <div className="text-sm text-slate-500">{f(b.doctor, 'specialty')} · {dateLabel(b.date)}</div>
                    <div className="text-sm text-slate-500">{t('Patient', 'রোগী')}: {b.patient_name}</div>
                  </div>
                  <StatusBadge status={b.status} />
                </div>
                <div className="mt-5 grid grid-cols-2 gap-3 text-center">
                  <div className="rounded-2xl bg-brand-700 text-white py-4">
                    <div className="text-xs uppercase tracking-wider text-brand-100">{t('Your serial', 'আপনার সিরিয়াল')}</div>
                    <div className="text-5xl font-extrabold font-num">{n(b.serial)}</div>
                  </div>
                  <div className="rounded-2xl bg-slate-100 py-4">
                    <div className="text-xs uppercase tracking-wider text-slate-500">{b.is_today ? t('Now serving', 'এখন চলছে') : t('Expected time', 'আনুমানিক সময়')}</div>
                    <div className={`font-extrabold font-num text-brand-900 ${b.is_today ? 'text-5xl' : 'text-2xl mt-3'}`}>
                      {b.is_today ? (b.now_serving !== null ? n(b.now_serving) : '—') : time(b.estimated_time)}
                    </div>
                  </div>
                </div>
                {b.status === 'waiting' && (
                  <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                    <div className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5"><Users className="w-4 h-4 text-slate-400" />{t(`${b.ahead} patients before you`, `আপনার আগে ${n(b.ahead)} জন`)}</div>
                    <div className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5">
                      <Clock className="w-4 h-4 text-slate-400" />
                      {b.is_today && b.now_serving !== null ? t(`About ${b.wait_minutes} min`, `প্রায় ${n(b.wait_minutes)} মিনিট`) : `${t('Around', 'আনুমানিক')} ${time(b.estimated_time)}`}
                    </div>
                  </div>
                )}
                <div className="mt-4 text-xs text-slate-400 font-num">{t('Code', 'কোড')}: {b.code}</div>
              </div>
            </article>
          );
        })}
      </div>

      {updated && rows && rows.length > 0 && (
        <p className="mt-5 text-xs text-slate-500 flex items-center gap-1.5">
          <RefreshCw className="w-3.5 h-3.5" /> {t('Updates by itself every 20 seconds.', 'প্রতি ২০ সেকেন্ডে নিজে থেকে আপডেট হয়।')}
        </p>
      )}
    </div>
  );
}
