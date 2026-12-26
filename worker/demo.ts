// Portfolio demo: once per day, fill the queue with fictional patients so the site never looks empty,
// and remove old bookings (visitors may type real phone numbers into a public demo).
import { minutesNowBD, toMinutes, weekday, addDays } from './time';
import { hashPassword, randomId } from './auth';
import { newCode } from './codes';

const NAMES = [
  'রহিমা বেগম', 'আব্দুল করিম', 'সুমাইয়া আক্তার', 'মো. জসিম উদ্দিন', 'ফাতেমা খাতুন', 'নাজমুল হক',
  'শাহনাজ পারভীন', 'রাশেদুল ইসলাম', 'মরিয়ম বিবি', 'হাবিবুর রহমান', 'তাসলিমা নাসরিন', 'আনোয়ার হোসেন',
  'জান্নাতুল ফেরদৌস', 'সাইফুল ইসলাম', 'রোকসানা আক্তার', 'কামরুল হাসান', 'শিরিন সুলতানা', 'মিজানুর রহমান',
  'আয়েশা সিদ্দিকা', 'শফিকুল আলম', 'নুসরাত জাহান', 'বিল্লাল হোসেন', 'সালমা বেগম', 'ইমরান হোসেন',
];
const PROBLEMS = ['জ্বর ও কাশি', 'পেট ব্যথা', 'মাথা ব্যথা', 'ফলো-আপ', 'রিপোর্ট দেখানো', 'হাঁটুতে ব্যথা', 'চুলকানি', 'প্রেসার চেক', ''];

const pick = <T,>(arr: T[], i: number) => arr[i % arr.length];

type DoctorRow = { id: string; days: string; start_time: string; minutes_per_patient: number; daily_limit: number };

export async function ensureDemoDay(db: D1Database, date: string) {
  // Claim the day atomically; only the first request of the day gets a row back.
  const claim = await db
    .prepare(
      `INSERT INTO settings (key, value) VALUES ('demo_day', ?1)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value WHERE settings.value <> excluded.value
       RETURNING value`,
    )
    .bind(date)
    .first();
  if (!claim) return;

  await db.prepare('DELETE FROM bookings WHERE date < ?').bind(addDays(date, -3)).run();

  const { results: doctors } = await db
    .prepare('SELECT id, days, start_time, minutes_per_patient, daily_limit FROM doctors WHERE active = 1')
    .all<DoctorRow>();
  const { results: leaves } = await db.prepare('SELECT doctor_id FROM leaves WHERE date = ?').bind(date).all<{ doctor_id: string }>();
  const onLeave = new Set(leaves.map((l) => l.doctor_id));
  const day = weekday(date);
  const now = minutesNowBD();

  const stmts: D1PreparedStatement[] = [];
  let n = 0;
  for (const d of doctors) {
    if (onLeave.has(d.id) || !d.days.split(',').map(Number).includes(day)) continue;
    const already = await db
      .prepare('SELECT COALESCE(MAX(serial), 0) AS m FROM bookings WHERE doctor_id = ? AND date = ?')
      .bind(d.id, date)
      .first<{ m: number }>();
    const start = already?.m ?? 0;
    const count = Math.max(4, Math.round(d.daily_limit * (0.45 + ((d.id.length * 7) % 20) / 100)));
    // How far the chamber would have got by now.
    const seen = Math.max(0, Math.min(count, Math.floor((now - toMinutes(d.start_time)) / d.minutes_per_patient)));
    for (let s = 1; s <= count; s++) {
      const serial = start + s;
      let status = 'waiting';
      if (s <= seen) status = s % 9 === 0 ? 'absent' : 'done';
      else if (s === seen + 1 && now >= toMinutes(d.start_time)) status = 'called';
      n++;
      stmts.push(
        db
          .prepare(
            `INSERT OR IGNORE INTO bookings (id, code, doctor_id, date, serial, patient_name, phone, age, gender, problem, source, status, called_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'demo', ?, ?)`,
          )
          .bind(
            randomId('bk'), newCode(), d.id, date, serial,
            pick(NAMES, n * 5 + s), `01000000${String(100 + ((n * 37) % 900))}`,
            18 + ((n * 13) % 55), n % 2 ? 'female' : 'male', pick(PROBLEMS, n + s),
            status, status === 'waiting' ? null : new Date().toISOString(),
          ),
      );
    }
  }
  if (stmts.length) await db.batch(stmts);
}

/** Creates the public demo admin the first time, so the demo panel can be tried. */
export async function ensureDemoAdmin(db: D1Database, email: string, password: string) {
  const exists = await db.prepare('SELECT 1 FROM admins LIMIT 1').first();
  if (exists) return;
  const { hash, salt } = await hashPassword(password);
  await db
    .prepare('INSERT OR IGNORE INTO admins (id, email, name, pass_hash, salt) VALUES (?, ?, ?, ?, ?)')
    .bind(randomId('adm'), email, 'Demo Admin', hash, salt)
    .run();
}
