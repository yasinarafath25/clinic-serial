import { useEffect, useState } from 'react';
import { api } from '../api';
import { errorText, useLang } from '../i18n';
import { Alert, Spinner } from '../components/ui';

type Row = { date: string; doctor_id: string; name_bn: string; name_en: string; fee: number; done: number; absent: number; cancelled: number; pending: number; online: number; total: number };

export default function Report() {
  const { t, n, f, dateLabel } = useLang();
  const [range, setRange] = useState(7);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setRows(null);
    const to = new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 10);
    const d = new Date(`${to}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - (range - 1));
    api<{ rows: Row[] }>(`/admin/report?from=${d.toISOString().slice(0, 10)}&to=${to}`, { admin: true })
      .then((r) => setRows(r.rows))
      .catch((e) => setError(e.code));
  }, [range]);

  const sum = (k: keyof Row) => (rows ?? []).reduce((a, r) => a + Number(r[k] || 0), 0);
  const income = (rows ?? []).reduce((a, r) => a + r.done * r.fee, 0);
  const onlineShare = sum('total') ? Math.round((sum('online') / sum('total')) * 100) : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-bold text-brand-900">{t('Report', 'রিপোর্ট')}</h1>
        <div className="ml-auto inline-flex rounded-xl bg-white border border-slate-200 p-1 text-sm font-semibold">
          {[1, 7, 30].map((d) => (
            <button key={d} onClick={() => setRange(d)} className={`px-3 py-1.5 rounded-lg ${range === d ? 'bg-brand-700 text-white' : 'text-slate-600'}`}>
              {d === 1 ? t('Today', 'আজ') : t(`${d} days`, `${n(d)} দিন`)}
            </button>
          ))}
        </div>
      </div>
      {error && <Alert>{errorText(error, t)}</Alert>}
      {!rows ? (
        <Spinner />
      ) : (
        <>
          <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
            {[
              [t('Total serials', 'মোট সিরিয়াল'), n(sum('total'))],
              [t('Patients seen', 'রোগী দেখা হয়েছে'), n(sum('done'))],
              [t('Booked online', 'অনলাইনে নেওয়া'), `${n(onlineShare)}%`],
              [t('Fees (seen × fee)', 'ফি আদায় (আনুমানিক)'), `৳${n(income.toLocaleString('en-IN'))}`],
            ].map(([k, v]) => (
              <div key={k} className="card p-5">
                <div className="text-sm text-slate-500">{k}</div>
                <div className="text-3xl font-bold font-num text-brand-900 mt-1">{v}</div>
              </div>
            ))}
          </div>
          <div className="card overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-500 text-left">
                <tr>
                  <th className="px-4 py-2.5">{t('Date', 'তারিখ')}</th>
                  <th className="px-4 py-2.5">{t('Doctor', 'ডাক্তার')}</th>
                  <th className="px-4 py-2.5 text-right">{t('Serials', 'সিরিয়াল')}</th>
                  <th className="px-4 py-2.5 text-right">{t('Seen', 'দেখা শেষ')}</th>
                  <th className="px-4 py-2.5 text-right">{t('Absent', 'আসেননি')}</th>
                  <th className="px-4 py-2.5 text-right">{t('Online', 'অনলাইন')}</th>
                  <th className="px-4 py-2.5 text-right">{t('Fees', 'ফি')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-500">{t('No data yet.', 'এখনো কোনো তথ্য নেই।')}</td></tr>}
                {rows.map((r) => (
                  <tr key={r.date + r.doctor_id}>
                    <td className="px-4 py-2.5 whitespace-nowrap">{dateLabel(r.date)}</td>
                    <td className="px-4 py-2.5">{f(r, 'name')}</td>
                    <td className="px-4 py-2.5 text-right font-num">{n(r.total)}</td>
                    <td className="px-4 py-2.5 text-right font-num text-emerald-700">{n(r.done)}</td>
                    <td className="px-4 py-2.5 text-right font-num text-rose-600">{n(r.absent)}</td>
                    <td className="px-4 py-2.5 text-right font-num">{n(r.online)}</td>
                    <td className="px-4 py-2.5 text-right font-num">৳{n((r.done * r.fee).toLocaleString('en-IN'))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
