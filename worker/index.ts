import { Hono, type Context, type Next } from 'hono';
import { addDays, estimatedTime, isDate, minutesNowBD, toMinutes, todayBD, weekday } from './time';
import { randomId, signToken, verifyPassword, verifyToken, hashPassword } from './auth';
import { newCode, isCode } from './codes';
import { ensureDemoAdmin, ensureDemoDay } from './demo';

type Env = {
  DB: D1Database;
  ASSETS: Fetcher;
  JWT_SECRET?: string;
  DEMO_MODE?: string;
  DEMO_ADMIN_EMAIL?: string;
  DEMO_ADMIN_PASSWORD?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
};
type Vars = { adminId: string };
type C = Context<{ Bindings: Env; Variables: Vars }>;

type Doctor = {
  id: string; name_bn: string; name_en: string; specialty_bn: string; specialty_en: string; degrees: string;
  photo_url: string; fee: number; days: string; start_time: string; minutes_per_patient: number;
  daily_limit: number; room: string; active: number; sort: number;
};
type Booking = {
  id: string; code: string; doctor_id: string; date: string; serial: number; patient_name: string; phone: string;
  age: number | null; gender: string; problem: string; source: string; status: string; called_at: string | null; created_at: string;
};

const BOOK_DAYS = 14; // patients can book today and the next 13 days
const MAX_ONLINE_PER_PHONE_PER_DAY = 3;
const STATUSES = ['waiting', 'called', 'done', 'absent', 'cancelled'] as const;
const DEMO_EMAIL = 'demo@clinic.ninestarbd.com';
const DEMO_PASSWORD = 'demo1234';

const isDemo = (env: Env) => env.DEMO_MODE === '1';
const isPhone = (s: unknown): s is string => typeof s === 'string' && /^01[3-9]\d{8}$/.test(s);
const cleanText = (s: unknown, max: number) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const normPhone = (s: unknown) =>
  typeof s === 'string'
    ? s.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d))).replace(/[\s-]/g, '').replace(/^\+?88/, '')
    : '';
const maskName = (name: string) => {
  const chars = [...name];
  return chars.length <= 2 ? `${chars[0] ?? ''}*` : `${chars.slice(0, 2).join('')}${'*'.repeat(Math.min(4, chars.length - 2))}`;
};
const worksOn = (d: Doctor, date: string) => d.days.split(',').map(Number).includes(weekday(date));
/** Today's chamber is closed for new bookings once its last slot has passed. */
const chamberOver = (d: Doctor, date: string) =>
  date === todayBD() && minutesNowBD() > toMinutes(d.start_time) + d.daily_limit * d.minutes_per_patient;

const app = new Hono<{ Bindings: Env; Variables: Vars }>().basePath('/api');

app.onError((err, c) => {
  console.error(err);
  return c.json({ error: 'server_error' }, 500);
});

// Demo: make sure today has sample patients before anything reads the queue
// (checked once per day per Worker instance, not on every request).
let demoDayDone = '';
app.use('*', async (c, next) => {
  const today = todayBD();
  if (isDemo(c.env) && demoDayDone !== today) {
    await ensureDemoDay(c.env.DB, today);
    demoDayDone = today;
  }
  await next();
});

async function settingsMap(db: D1Database) {
  const { results } = await db.prepare("SELECT key, value FROM settings WHERE key <> 'demo_day'").all<{ key: string; value: string }>();
  return Object.fromEntries(results.map((r) => [r.key, r.value]));
}

async function getDoctor(db: D1Database, id: unknown) {
  if (typeof id !== 'string') return null;
  return db.prepare('SELECT * FROM doctors WHERE id = ?').bind(id).first<Doctor>();
}

async function nowServing(db: D1Database, doctorId: string, date: string) {
  const r = await db
    .prepare("SELECT serial FROM bookings WHERE doctor_id = ? AND date = ? AND status = 'called' ORDER BY called_at DESC LIMIT 1")
    .bind(doctorId, date)
    .first<{ serial: number }>();
  return r?.serial ?? null;
}

/** Counts of active (not cancelled) bookings per doctor/date over a range. */
async function bookedCounts(db: D1Database, from: string, to: string) {
  const { results } = await db
    .prepare("SELECT doctor_id, date, COUNT(*) AS n FROM bookings WHERE date BETWEEN ? AND ? AND status <> 'cancelled' GROUP BY doctor_id, date")
    .bind(from, to)
    .all<{ doctor_id: string; date: string; n: number }>();
  return new Map(results.map((r) => [`${r.doctor_id}|${r.date}`, r.n]));
}

async function leaveSet(db: D1Database, from: string, to: string) {
  const { results } = await db.prepare('SELECT doctor_id, date FROM leaves WHERE date BETWEEN ? AND ?').bind(from, to).all<{ doctor_id: string; date: string }>();
  return new Set(results.map((r) => `${r.doctor_id}|${r.date}`));
}

function publicDoctor(d: Doctor) {
  const { active: _a, sort: _s, ...rest } = d;
  return { ...rest, days: d.days.split(',').filter(Boolean).map(Number) };
}

/** Creates a booking with the next serial number. Returns the booking or an error code. */
async function createBooking(
  env: Env,
  input: { doctor: Doctor; date: string; name: string; phone: string; age: number | null; gender: string; problem: string; source: 'online' | 'counter' },
): Promise<{ ok: true; booking: Booking } | { ok: false; error: string }> {
  const { doctor: d, date } = input;
  const db = env.DB;
  if (await db.prepare('SELECT 1 FROM leaves WHERE doctor_id = ? AND date = ?').bind(d.id, date).first()) return { ok: false, error: 'doctor_on_leave' };
  if (input.source === 'online') {
    if (!worksOn(d, date)) return { ok: false, error: 'doctor_not_sitting' };
    if (chamberOver(d, date)) return { ok: false, error: 'chamber_over' };
    const dup = await db
      .prepare("SELECT 1 FROM bookings WHERE phone = ? AND doctor_id = ? AND date = ? AND status <> 'cancelled'")
      .bind(input.phone, d.id, date)
      .first();
    if (dup) return { ok: false, error: 'already_booked' };
    const perDay = await db
      .prepare("SELECT COUNT(*) AS n FROM bookings WHERE phone = ? AND date = ? AND source = 'online' AND status <> 'cancelled'")
      .bind(input.phone, date)
      .first<{ n: number }>();
    if ((perDay?.n ?? 0) >= MAX_ONLINE_PER_PHONE_PER_DAY) return { ok: false, error: 'too_many' };
  }
  const count = await db
    .prepare("SELECT COUNT(*) AS n FROM bookings WHERE doctor_id = ? AND date = ? AND status <> 'cancelled'")
    .bind(d.id, date)
    .first<{ n: number }>();
  if (input.source === 'online' && (count?.n ?? 0) >= d.daily_limit) return { ok: false, error: 'full' };

  // D1 runs writes one at a time, so MAX(serial)+1 inside the INSERT cannot hand out the same number twice;
  // the UNIQUE constraint is a second guard, and a code collision is retried.
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const row = await db
        .prepare(
          `INSERT INTO bookings (id, code, doctor_id, date, serial, patient_name, phone, age, gender, problem, source)
           SELECT ?1, ?2, ?3, ?4, COALESCE(MAX(serial), 0) + 1, ?5, ?6, ?7, ?8, ?9, ?10 FROM bookings WHERE doctor_id = ?3 AND date = ?4
           RETURNING *`,
        )
        .bind(randomId('bk'), newCode(), d.id, date, input.name, input.phone, input.age, input.gender, input.problem, input.source)
        .first<Booking>();
      if (row) return { ok: true, booking: row };
    } catch (e) {
      if (!String(e).includes('UNIQUE')) throw e;
    }
  }
  return { ok: false, error: 'try_again' };
}

function bookingView(b: Booking, d: Doctor) {
  return {
    code: b.code,
    serial: b.serial,
    date: b.date,
    status: b.status,
    doctor: { id: d.id, name_bn: d.name_bn, name_en: d.name_en, specialty_bn: d.specialty_bn, specialty_en: d.specialty_en, room: d.room, fee: d.fee },
    estimated_time: estimatedTime(d.start_time, b.serial, d.minutes_per_patient),
    start_time: d.start_time,
    minutes_per_patient: d.minutes_per_patient,
  };
}

async function notifyTelegram(env: Env, text: string) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return;
  await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text }),
  }).catch(() => undefined);
}

// ───────────────────────── Public ─────────────────────────

app.get('/clinic', async (c) => {
  const s = await settingsMap(c.env.DB);
  return c.json({
    settings: s,
    today: todayBD(),
    demo: isDemo(c.env) ? { email: c.env.DEMO_ADMIN_EMAIL || DEMO_EMAIL, password: c.env.DEMO_ADMIN_PASSWORD || DEMO_PASSWORD } : null,
  });
});

app.get('/doctors', async (c) => {
  const db = c.env.DB;
  const today = todayBD();
  const last = addDays(today, BOOK_DAYS - 1);
  const { results } = await db.prepare('SELECT * FROM doctors WHERE active = 1 ORDER BY sort, name_en').all<Doctor>();
  const counts = await bookedCounts(db, today, last);
  const leaves = await leaveSet(db, today, last);
  const doctors = await Promise.all(
    results.map(async (d) => {
      const days = [];
      for (let i = 0; i < BOOK_DAYS; i++) {
        const date = addDays(today, i);
        const booked = counts.get(`${d.id}|${date}`) ?? 0;
        const leave = leaves.has(`${d.id}|${date}`);
        const sitting = worksOn(d, date) && !leave;
        const over = sitting && chamberOver(d, date);
        days.push({
          date,
          sitting,
          leave,
          booked,
          remaining: sitting && !over ? Math.max(0, d.daily_limit - booked) : 0,
          over,
          next_time: sitting ? estimatedTime(d.start_time, booked + 1, d.minutes_per_patient) : null,
        });
      }
      return { ...publicDoctor(d), now_serving: await nowServing(db, d.id, today), availability: days };
    }),
  );
  c.header('Cache-Control', 'no-store');
  return c.json({ today, doctors });
});

app.post('/book', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const doctor = await getDoctor(c.env.DB, body.doctor_id);
  if (!doctor || !doctor.active) return c.json({ error: 'doctor_not_found' }, 404);
  const today = todayBD();
  if (!isDate(body.date) || body.date < today || body.date > addDays(today, BOOK_DAYS - 1)) return c.json({ error: 'bad_date' }, 400);
  const name = cleanText(body.name, 60);
  if ([...name].length < 2) return c.json({ error: 'bad_name' }, 400);
  const phone = normPhone(body.phone);
  if (!isPhone(phone)) return c.json({ error: 'bad_phone' }, 400);
  const age = Number.isInteger(Number(body.age)) && Number(body.age) > 0 && Number(body.age) < 120 ? Number(body.age) : null;
  const gender = ['male', 'female', 'other'].includes(body.gender) ? body.gender : '';
  const problem = cleanText(body.problem, 200);

  const r = await createBooking(c.env, { doctor, date: body.date, name, phone, age, gender, problem, source: 'online' });
  if (!r.ok) return c.json({ error: r.error }, r.error === 'try_again' ? 503 : 409);
  const v = bookingView(r.booking, doctor);
  c.executionCtx.waitUntil(
    notifyTelegram(
      c.env,
      `🩺 নতুন সিরিয়াল\n${doctor.name_bn}\nতারিখ: ${v.date} · সিরিয়াল: ${v.serial} (আনুমানিক ${v.estimated_time})\nরোগী: ${name} · ${phone}${problem ? `\nসমস্যা: ${problem}` : ''}`,
    ),
  );
  return c.json({ booking: { ...v, patient_name: name } }, 201);
});

app.get('/track', async (c) => {
  const db = c.env.DB;
  const code = (c.req.query('code') || '').toUpperCase().trim();
  const phone = normPhone(c.req.query('phone'));
  let rows: Booking[] = [];
  if (isCode(code)) {
    const b = await db.prepare('SELECT * FROM bookings WHERE code = ?').bind(code).first<Booking>();
    rows = b ? [b] : [];
  } else if (isPhone(phone)) {
    const { results } = await db
      .prepare("SELECT * FROM bookings WHERE phone = ? AND date >= ? AND status <> 'cancelled' ORDER BY date, serial LIMIT 10")
      .bind(phone, todayBD())
      .all<Booking>();
    rows = results;
  } else {
    return c.json({ error: 'bad_query' }, 400);
  }
  const out = [];
  for (const b of rows) {
    const d = await getDoctor(db, b.doctor_id);
    if (!d) continue;
    const serving = await nowServing(db, d.id, b.date);
    const ahead = await db
      .prepare("SELECT COUNT(*) AS n FROM bookings WHERE doctor_id = ? AND date = ? AND serial < ? AND status IN ('waiting', 'called')")
      .bind(d.id, b.date, b.serial)
      .first<{ n: number }>();
    out.push({
      ...bookingView(b, d),
      // Looking up by phone shows a shortened name only; the code holder sees the full name.
      patient_name: isCode(code) ? b.patient_name : maskName(b.patient_name),
      now_serving: serving,
      ahead: b.status === 'waiting' ? ahead?.n ?? 0 : 0,
      wait_minutes: b.status === 'waiting' ? (ahead?.n ?? 0) * d.minutes_per_patient : 0,
      is_today: b.date === todayBD(),
    });
  }
  c.header('Cache-Control', 'no-store');
  return c.json({ bookings: out });
});

// Waiting-room TV screen.
app.get('/display', async (c) => {
  const db = c.env.DB;
  const today = todayBD();
  const { results } = await db.prepare('SELECT * FROM doctors WHERE active = 1 ORDER BY sort, name_en').all<Doctor>();
  const leaves = await leaveSet(db, today, today);
  const out = [];
  for (const d of results) {
    if (!worksOn(d, today) || leaves.has(`${d.id}|${today}`)) continue;
    const { results: next } = await db
      .prepare("SELECT serial FROM bookings WHERE doctor_id = ? AND date = ? AND status = 'waiting' ORDER BY serial LIMIT 4")
      .bind(d.id, today)
      .all<{ serial: number }>();
    const waiting = await db
      .prepare("SELECT COUNT(*) AS n FROM bookings WHERE doctor_id = ? AND date = ? AND status = 'waiting'")
      .bind(d.id, today)
      .first<{ n: number }>();
    out.push({
      id: d.id, name_bn: d.name_bn, name_en: d.name_en, specialty_bn: d.specialty_bn, specialty_en: d.specialty_en, room: d.room,
      start_time: d.start_time,
      now_serving: await nowServing(db, d.id, today),
      next: next.map((n) => n.serial),
      waiting: waiting?.n ?? 0,
    });
  }
  c.header('Cache-Control', 'no-store');
  return c.json({ today, doctors: out });
});

// ───────────────────────── Admin ─────────────────────────

app.post('/admin/login', async (c) => {
  if (!c.env.JWT_SECRET) return c.json({ error: 'not_configured' }, 500);
  if (isDemo(c.env)) await ensureDemoAdmin(c.env.DB, c.env.DEMO_ADMIN_EMAIL || DEMO_EMAIL, c.env.DEMO_ADMIN_PASSWORD || DEMO_PASSWORD);
  const body = await c.req.json().catch(() => ({}));
  const email = cleanText(body.email, 120).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  const admin = await c.env.DB.prepare('SELECT * FROM admins WHERE email = ?').bind(email).first<{ id: string; email: string; name: string; pass_hash: string; salt: string }>();
  if (!admin || !(await verifyPassword(password, admin.pass_hash, admin.salt))) return c.json({ error: 'bad_login' }, 401);
  const token = await signToken({ sub: admin.id, email: admin.email, exp: Math.floor(Date.now() / 1000) + 7 * 24 * 3600 }, c.env.JWT_SECRET);
  return c.json({ token, admin: { email: admin.email, name: admin.name } });
});

async function requireAdmin(c: C, next: Next) {
  const token = (c.req.header('authorization') || '').replace(/^Bearer\s+/i, '');
  const p = c.env.JWT_SECRET && token ? await verifyToken(token, c.env.JWT_SECRET) : null;
  if (!p) return c.json({ error: 'unauthorized' }, 401);
  const exists = await c.env.DB.prepare('SELECT id FROM admins WHERE id = ?').bind(p.sub).first();
  if (!exists) return c.json({ error: 'unauthorized' }, 401);
  c.set('adminId', p.sub);
  await next();
}
app.use('/admin/*', async (c, next) => (c.req.path === '/api/admin/login' ? next() : requireAdmin(c, next)));

app.get('/admin/me', async (c) => {
  const a = await c.env.DB.prepare('SELECT email, name FROM admins WHERE id = ?').bind(c.get('adminId')).first();
  return c.json({ admin: a, demo: isDemo(c.env) });
});

app.get('/admin/day', async (c) => {
  const db = c.env.DB;
  const date = isDate(c.req.query('date')) ? c.req.query('date')! : todayBD();
  const { results: doctors } = await db.prepare('SELECT * FROM doctors ORDER BY active DESC, sort, name_en').all<Doctor>();
  const { results: bookings } = await db.prepare('SELECT * FROM bookings WHERE date = ? ORDER BY serial').bind(date).all<Booking>();
  const leaves = await leaveSet(db, date, date);
  const out = doctors
    .filter((d) => d.active || bookings.some((b) => b.doctor_id === d.id))
    .map((d) => {
      const list = bookings.filter((b) => b.doctor_id === d.id);
      const called = list.filter((b) => b.status === 'called').sort((a, b) => String(b.called_at).localeCompare(String(a.called_at)))[0];
      return {
        doctor: publicDoctor(d),
        active: !!d.active,
        sitting: worksOn(d, date) && !leaves.has(`${d.id}|${date}`),
        leave: leaves.has(`${d.id}|${date}`),
        now_serving: called?.serial ?? null,
        counts: Object.fromEntries(STATUSES.map((s) => [s, list.filter((b) => b.status === s).length])),
        bookings: list.map((b) => ({ ...b, estimated_time: estimatedTime(d.start_time, b.serial, d.minutes_per_patient) })),
      };
    });
  return c.json({ date, today: todayBD(), doctors: out });
});

// Calls the next waiting patient: the one being seen is marked done.
app.post('/admin/next', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const date = isDate(body.date) ? body.date : todayBD();
  const d = await getDoctor(c.env.DB, body.doctor_id);
  if (!d) return c.json({ error: 'doctor_not_found' }, 404);
  const now = new Date().toISOString();
  const [, called] = await c.env.DB.batch([
    c.env.DB.prepare("UPDATE bookings SET status = 'done', updated_at = ? WHERE doctor_id = ? AND date = ? AND status = 'called'").bind(now, d.id, date),
    c.env.DB.prepare(
      `UPDATE bookings SET status = 'called', called_at = ?1, updated_at = ?1
       WHERE id = (SELECT id FROM bookings WHERE doctor_id = ?2 AND date = ?3 AND status = 'waiting' ORDER BY serial LIMIT 1)
       RETURNING serial, patient_name`,
    ).bind(now, d.id, date),
  ]);
  const row = (called.results as { serial: number; patient_name: string }[])[0];
  return c.json({ called: row ?? null });
});

app.post('/admin/bookings/:id/status', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const status = body.status;
  if (!STATUSES.includes(status)) return c.json({ error: 'bad_status' }, 400);
  const db = c.env.DB;
  const b = await db.prepare('SELECT * FROM bookings WHERE id = ?').bind(c.req.param('id')).first<Booking>();
  if (!b) return c.json({ error: 'not_found' }, 404);
  const now = new Date().toISOString();
  const stmts = [];
  // Only one patient is "in the room" per doctor: calling someone finishes whoever was called before.
  if (status === 'called') {
    stmts.push(db.prepare("UPDATE bookings SET status = 'done', updated_at = ? WHERE doctor_id = ? AND date = ? AND status = 'called' AND id <> ?").bind(now, b.doctor_id, b.date, b.id));
  }
  stmts.push(
    db.prepare('UPDATE bookings SET status = ?, called_at = CASE WHEN ? = \'called\' THEN ? ELSE called_at END, updated_at = ? WHERE id = ?').bind(status, status, now, now, b.id),
  );
  await db.batch(stmts);
  return c.json({ ok: true });
});

// Walk-in patient added at the counter (no online limits).
app.post('/admin/bookings', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const doctor = await getDoctor(c.env.DB, body.doctor_id);
  if (!doctor) return c.json({ error: 'doctor_not_found' }, 404);
  if (!isDate(body.date)) return c.json({ error: 'bad_date' }, 400);
  const name = cleanText(body.name, 60);
  if ([...name].length < 2) return c.json({ error: 'bad_name' }, 400);
  const phone = normPhone(body.phone);
  if (phone && !isPhone(phone)) return c.json({ error: 'bad_phone' }, 400);
  const age = Number.isInteger(Number(body.age)) && Number(body.age) > 0 && Number(body.age) < 120 ? Number(body.age) : null;
  const gender = ['male', 'female', 'other'].includes(body.gender) ? body.gender : '';
  const r = await createBooking(c.env, { doctor, date: body.date, name, phone, age, gender, problem: cleanText(body.problem, 200), source: 'counter' });
  if (!r.ok) return c.json({ error: r.error }, 409);
  return c.json({ booking: bookingView(r.booking, doctor) }, 201);
});

app.get('/admin/doctors', async (c) => {
  const { results } = await c.env.DB.prepare('SELECT * FROM doctors ORDER BY sort, name_en').all<Doctor>();
  return c.json({ doctors: results.map((d) => ({ ...publicDoctor(d), active: !!d.active, sort: d.sort })) });
});

function doctorInput(body: Record<string, unknown>) {
  const days = Array.isArray(body.days) ? [...new Set(body.days.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))].sort() : [];
  const time = typeof body.start_time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(body.start_time) ? body.start_time : null;
  const int = (v: unknown, min: number, max: number) => (Number.isInteger(Number(v)) && Number(v) >= min && Number(v) <= max ? Number(v) : null);
  const v = {
    name_bn: cleanText(body.name_bn, 80),
    name_en: cleanText(body.name_en, 80),
    specialty_bn: cleanText(body.specialty_bn, 80),
    specialty_en: cleanText(body.specialty_en, 80),
    degrees: cleanText(body.degrees, 120),
    photo_url: typeof body.photo_url === 'string' && /^https:\/\//.test(body.photo_url) ? body.photo_url.slice(0, 500) : '',
    fee: int(body.fee, 0, 100000),
    days: days.join(','),
    start_time: time,
    minutes_per_patient: int(body.minutes_per_patient, 2, 120),
    daily_limit: int(body.daily_limit, 1, 300),
    room: cleanText(body.room, 20),
    active: body.active === false ? 0 : 1,
    sort: int(body.sort, 0, 999) ?? 0,
  };
  if (!v.name_bn || !v.name_en || !v.specialty_bn || !v.specialty_en || v.fee === null || !v.days || !v.start_time || v.minutes_per_patient === null || v.daily_limit === null) return null;
  return v;
}

app.post('/admin/doctors', async (c) => {
  const v = doctorInput(await c.req.json().catch(() => ({})));
  if (!v) return c.json({ error: 'bad_input' }, 400);
  const id = randomId('doc');
  await c.env.DB.prepare(
    `INSERT INTO doctors (id, name_bn, name_en, specialty_bn, specialty_en, degrees, photo_url, fee, days, start_time, minutes_per_patient, daily_limit, room, active, sort)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(id, v.name_bn, v.name_en, v.specialty_bn, v.specialty_en, v.degrees, v.photo_url, v.fee, v.days, v.start_time, v.minutes_per_patient, v.daily_limit, v.room, v.active, v.sort).run();
  return c.json({ id }, 201);
});

app.put('/admin/doctors/:id', async (c) => {
  const v = doctorInput(await c.req.json().catch(() => ({})));
  if (!v) return c.json({ error: 'bad_input' }, 400);
  const r = await c.env.DB.prepare(
    `UPDATE doctors SET name_bn = ?, name_en = ?, specialty_bn = ?, specialty_en = ?, degrees = ?, photo_url = ?, fee = ?, days = ?, start_time = ?,
     minutes_per_patient = ?, daily_limit = ?, room = ?, active = ?, sort = ? WHERE id = ?`,
  ).bind(v.name_bn, v.name_en, v.specialty_bn, v.specialty_en, v.degrees, v.photo_url, v.fee, v.days, v.start_time, v.minutes_per_patient, v.daily_limit, v.room, v.active, v.sort, c.req.param('id')).run();
  if (!r.meta.changes) return c.json({ error: 'not_found' }, 404);
  return c.json({ ok: true });
});

app.get('/admin/leaves', async (c) => {
  const { results } = await c.env.DB.prepare('SELECT * FROM leaves WHERE date >= ? ORDER BY date').bind(todayBD()).all();
  return c.json({ leaves: results });
});

app.post('/admin/leaves', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const d = await getDoctor(c.env.DB, body.doctor_id);
  if (!d || !isDate(body.date)) return c.json({ error: 'bad_input' }, 400);
  await c.env.DB.prepare('INSERT OR REPLACE INTO leaves (doctor_id, date, note) VALUES (?, ?, ?)').bind(d.id, body.date, cleanText(body.note, 120)).run();
  const waiting = await c.env.DB.prepare("SELECT COUNT(*) AS n FROM bookings WHERE doctor_id = ? AND date = ? AND status = 'waiting'").bind(d.id, body.date).first<{ n: number }>();
  return c.json({ ok: true, affected_bookings: waiting?.n ?? 0 });
});

app.delete('/admin/leaves/:doctor/:date', async (c) => {
  await c.env.DB.prepare('DELETE FROM leaves WHERE doctor_id = ? AND date = ?').bind(c.req.param('doctor'), c.req.param('date')).run();
  return c.json({ ok: true });
});

const SETTING_KEYS = ['clinic_name_bn', 'clinic_name_en', 'tagline_bn', 'tagline_en', 'address_bn', 'address_en', 'phone', 'notice_bn', 'notice_en'];

app.get('/admin/settings', async (c) => c.json({ settings: await settingsMap(c.env.DB) }));

app.put('/admin/settings', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const stmts = SETTING_KEYS.filter((k) => typeof body[k] === 'string').map((k) =>
    c.env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind(k, cleanText(body[k], 300)),
  );
  if (stmts.length) await c.env.DB.batch(stmts);
  return c.json({ ok: true });
});

// Daily summary for a date range: patients seen, absent, and fees for those seen.
app.get('/admin/report', async (c) => {
  const to = isDate(c.req.query('to')) ? c.req.query('to')! : todayBD();
  const from = isDate(c.req.query('from')) ? c.req.query('from')! : addDays(to, -6);
  const { results } = await c.env.DB.prepare(
    `SELECT b.date, b.doctor_id, d.name_bn, d.name_en, d.fee,
            SUM(b.status = 'done') AS done, SUM(b.status = 'absent') AS absent, SUM(b.status = 'cancelled') AS cancelled,
            SUM(b.status IN ('waiting', 'called')) AS pending, SUM(b.source = 'online') AS online, COUNT(*) AS total
     FROM bookings b JOIN doctors d ON d.id = b.doctor_id
     WHERE b.date BETWEEN ? AND ? GROUP BY b.date, b.doctor_id ORDER BY b.date DESC, d.sort`,
  ).bind(from, to).all();
  return c.json({ from, to, rows: results });
});

app.put('/admin/password', async (c) => {
  if (isDemo(c.env)) return c.json({ error: 'demo_locked' }, 403);
  const body = await c.req.json().catch(() => ({}));
  const admin = await c.env.DB.prepare('SELECT * FROM admins WHERE id = ?').bind(c.get('adminId')).first<{ pass_hash: string; salt: string }>();
  if (!admin || typeof body.current !== 'string' || !(await verifyPassword(body.current, admin.pass_hash, admin.salt))) return c.json({ error: 'bad_login' }, 401);
  if (typeof body.next !== 'string' || body.next.length < 8) return c.json({ error: 'weak_password' }, 400);
  const { hash, salt } = await hashPassword(body.next);
  await c.env.DB.prepare('UPDATE admins SET pass_hash = ?, salt = ? WHERE id = ?').bind(hash, salt, c.get('adminId')).run();
  return c.json({ ok: true });
});

app.all('*', (c) => c.json({ error: 'not_found' }, 404));

export default app;
