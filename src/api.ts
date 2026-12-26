// Small fetch wrapper. Errors come back as { error: code } so pages can show a friendly message.
const TOKEN_KEY = 'clinic_admin_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t: string | null) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

export class ApiError extends Error {
  constructor(public code: string, public status: number) {
    super(code);
  }
}

let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (fn: (() => void) | null) => {
  onUnauthorized = fn;
};

export async function api<T = unknown>(path: string, opts: { method?: string; body?: unknown; admin?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  const token = getToken();
  if (opts.admin && token) headers.authorization = `Bearer ${token}`;
  let res: Response;
  try {
    res = await fetch(`/api${path}`, { method: opts.method || 'GET', headers, body: opts.body === undefined ? undefined : JSON.stringify(opts.body) });
  } catch {
    throw new ApiError('network', 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && opts.admin && onUnauthorized) onUnauthorized();
    throw new ApiError(data.error || 'server_error', res.status);
  }
  return data as T;
}

// ── Shared types (mirror the Worker's responses) ──
export type Availability = { date: string; sitting: boolean; leave: boolean; booked: number; remaining: number; over: boolean; next_time: string | null };
export type Doctor = {
  id: string; name_bn: string; name_en: string; specialty_bn: string; specialty_en: string; degrees: string; photo_url: string;
  fee: number; days: number[]; start_time: string; minutes_per_patient: number; daily_limit: number; room: string;
};
export type PublicDoctor = Doctor & { now_serving: number | null; availability: Availability[] };
export type BookingView = {
  code: string; serial: number; date: string; status: string; patient_name: string; estimated_time: string; start_time: string;
  minutes_per_patient: number;
  doctor: { id: string; name_bn: string; name_en: string; specialty_bn: string; specialty_en: string; room: string; fee: number };
};
export type TrackedBooking = BookingView & { now_serving: number | null; ahead: number; wait_minutes: number; is_today: boolean };
export type Clinic = { settings: Record<string, string>; today: string; demo: { email: string; password: string } | null };

// Codes of serials booked from this browser, so the patient can find them again.
const MY_KEY = 'clinic_my_codes';
export const myCodes = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(MY_KEY) || '[]');
  } catch {
    return [];
  }
};
export const rememberCode = (code: string) => localStorage.setItem(MY_KEY, JSON.stringify([code, ...myCodes().filter((c) => c !== code)].slice(0, 10)));
