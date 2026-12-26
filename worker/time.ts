// All clinic times are Bangladesh time (UTC+6, no daylight saving).
const BD_OFFSET_MS = 6 * 60 * 60 * 1000;

const bdNow = () => new Date(Date.now() + BD_OFFSET_MS);

export const todayBD = () => bdNow().toISOString().slice(0, 10);

export const minutesNowBD = () => {
  const d = bdNow();
  return d.getUTCHours() * 60 + d.getUTCMinutes();
};

export const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** 0 = Sunday … 6 = Saturday */
export const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();

export const isDate = (s: unknown): s is string =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

export const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

export const fromMinutes = (mins: number) => {
  const m = ((mins % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

/** Expected time a serial is seen: start + (serial − 1) × minutes per patient. */
export const estimatedTime = (start: string, serial: number, perPatient: number) =>
  fromMinutes(toMinutes(start) + (serial - 1) * perPatient);
