// End-to-end API checks against a running local Worker: `npm run dev:api`, then `npm test`.
// Uses the local demo database only.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const API = process.env.API_URL || 'http://127.0.0.1:8790/api';
const j = async (path, opts = {}) => {
  const r = await fetch(API + path, { ...opts, headers: { 'content-type': 'application/json', ...(opts.headers || {}) } });
  return { status: r.status, body: await r.json() };
};
const randPhone = () => `017${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;

let doctors;
let firstOpen;
test('doctors list with 14 days of availability', async () => {
  const r = await j('/doctors');
  assert.equal(r.status, 200);
  doctors = r.body.doctors;
  assert.ok(doctors.length >= 5);
  for (const d of doctors) assert.equal(d.availability.length, 14);
  firstOpen = doctors.flatMap((d) => d.availability.filter((a) => a.remaining > 0).map((a) => ({ d, a })))[0];
  assert.ok(firstOpen, 'some doctor has a free day');
});

test('booking gives sequential serials and rejects duplicates', async () => {
  const { d, a } = firstOpen;
  const p1 = randPhone();
  const b1 = await j('/book', { method: 'POST', body: JSON.stringify({ doctor_id: d.id, date: a.date, name: 'টেস্ট রোগী', phone: p1, age: 30 }) });
  assert.equal(b1.status, 201, JSON.stringify(b1.body));
  const b2 = await j('/book', { method: 'POST', body: JSON.stringify({ doctor_id: d.id, date: a.date, name: 'Second Test', phone: randPhone() }) });
  assert.equal(b2.status, 201);
  assert.equal(b2.body.booking.serial, b1.body.booking.serial + 1);
  const dup = await j('/book', { method: 'POST', body: JSON.stringify({ doctor_id: d.id, date: a.date, name: 'টেস্ট রোগী', phone: p1 }) });
  assert.equal(dup.status, 409);
  assert.equal(dup.body.error, 'already_booked');

  const t = await j(`/track?code=${b1.body.booking.code}`);
  assert.equal(t.body.bookings[0].serial, b1.body.booking.serial);
  assert.equal(t.body.bookings[0].patient_name, 'টেস্ট রোগী');
  const byPhone = await j(`/track?phone=${p1}`);
  assert.notEqual(byPhone.body.bookings[0].patient_name, 'টেস্ট রোগী', 'phone lookup masks the name');
});

test('parallel bookings never share a serial', async () => {
  const { d, a } = firstOpen;
  const rs = await Promise.all(
    Array.from({ length: 6 }, (_, i) =>
      j('/book', { method: 'POST', body: JSON.stringify({ doctor_id: d.id, date: a.date, name: `Parallel ${i}`, phone: randPhone() }) }),
    ),
  );
  const serials = rs.filter((r) => r.status === 201).map((r) => r.body.booking.serial);
  assert.equal(new Set(serials).size, serials.length);
});

test('validation: bad phone, bad date, unknown doctor, day off', async () => {
  const { d, a } = firstOpen;
  assert.equal((await j('/book', { method: 'POST', body: JSON.stringify({ doctor_id: d.id, date: a.date, name: 'X Y', phone: '12345' }) })).body.error, 'bad_phone');
  assert.equal((await j('/book', { method: 'POST', body: JSON.stringify({ doctor_id: d.id, date: '2020-01-01', name: 'X Y', phone: randPhone() }) })).body.error, 'bad_date');
  assert.equal((await j('/book', { method: 'POST', body: JSON.stringify({ doctor_id: 'nope', date: a.date, name: 'X Y', phone: randPhone() }) })).status, 404);
  const off = doctors.flatMap((dd) => dd.availability.filter((x) => !x.sitting && !x.leave).map((x) => ({ dd, x })))[0];
  if (off) {
    const r = await j('/book', { method: 'POST', body: JSON.stringify({ doctor_id: off.dd.id, date: off.x.date, name: 'X Y', phone: randPhone() }) });
    assert.equal(r.body.error, 'doctor_not_sitting');
  }
});

test('admin: login required, next patient, walk-in', async () => {
  assert.equal((await j('/admin/day')).status, 401);
  assert.equal((await j('/admin/day', { headers: { authorization: 'Bearer forged.token' } })).status, 401);
  const clinic = await j('/clinic');
  const login = await j('/admin/login', { method: 'POST', body: JSON.stringify(clinic.body.demo) });
  assert.equal(login.status, 200);
  const auth = { authorization: `Bearer ${login.body.token}` };
  assert.equal((await j('/admin/login', { method: 'POST', body: JSON.stringify({ email: clinic.body.demo.email, password: 'wrong' }) })).status, 401);

  const { d, a } = firstOpen;
  const day = await j(`/admin/day?date=${a.date}`, { headers: auth });
  const row = day.body.doctors.find((x) => x.doctor.id === d.id);
  const firstWaiting = row.bookings.find((b) => b.status === 'waiting');
  const next = await j('/admin/next', { method: 'POST', headers: auth, body: JSON.stringify({ doctor_id: d.id, date: a.date }) });
  assert.equal(next.body.called.serial, firstWaiting.serial);
  const next2 = await j('/admin/next', { method: 'POST', headers: auth, body: JSON.stringify({ doctor_id: d.id, date: a.date }) });
  assert.ok(next2.body.called.serial > firstWaiting.serial);
  const after = await j(`/admin/day?date=${a.date}`, { headers: auth });
  const r2 = after.body.doctors.find((x) => x.doctor.id === d.id);
  assert.equal(r2.counts.called, 1, 'only one patient is called at a time');
  assert.equal(r2.now_serving, next2.body.called.serial);

  const walk = await j('/admin/bookings', { method: 'POST', headers: auth, body: JSON.stringify({ doctor_id: d.id, date: a.date, name: 'Walk In' }) });
  assert.equal(walk.status, 201);
});
