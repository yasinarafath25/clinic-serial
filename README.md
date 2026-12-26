# Clinic Serial — online doctor serial system

A Nine Star Technologies portfolio project: patients book a doctor's serial online and watch the queue live;
the clinic runs the queue from an admin panel and a waiting-room TV screen.

## What it does

**Patients** (`/`)
- See doctors, the days they sit, fee, and how many serials are left for the next 14 days.
- Book a serial with name + mobile → get a serial number, expected time and a 6-letter code at once.
- `/track` — see live (every 20 s) which number is being seen, how many are ahead, and roughly how long to wait.
  Look up by code (full details) or by mobile number (name shortened).
- Bangla first, English toggle.

**Clinic**
- `/admin` — today's queue per doctor, big "call next patient" button, mark seen / absent / cancelled,
  add walk-in patients at the counter, doctors (days, start time, minutes per patient, daily limit, fee),
  leave days, a report (serials, seen, online share, fees), clinic details.
- `/display` — full-screen waiting-room TV: "now serving" per doctor, next numbers, chime when a number changes.

**Rules enforced by the server**
- Serial numbers are handed out by the database in one statement, so two patients never get the same number.
- No booking on a doctor's day off or leave day, after today's chamber has ended, or past the daily limit.
- One serial per mobile per doctor per day; at most 3 online serials per mobile per day.
- Bangladeshi mobile numbers only (`01[3-9]XXXXXXXX`, Bangla digits accepted).

## Stack

One Cloudflare Worker (Hono) serves the API at `/api/*` and the built React site (Vite, Tailwind 4).
Data is in Cloudflare D1 (SQLite). Times are Bangladesh time (UTC+6).

## Run locally

```bash
npm install
npm run db:local          # create tables + demo doctors in the local database
# .dev.vars must contain JWT_SECRET=<long random string>
npx vite build            # the Worker serves dist/
npm run dev:api           # http://127.0.0.1:8790
npm test                  # API checks (needs dev:api running)
```

For live-reloading UI work run `npm run dev` too (http://localhost:5180, proxies /api to 8790).

## Demo mode

`DEMO_MODE = "1"` in `wrangler.jsonc`:
- each day fills the queue with fictional patients (phone numbers `01000000xxx`, not real numbers);
- deletes bookings older than 3 days (visitors may type real numbers into a public demo);
- creates a public demo admin `demo@clinic.ninestarbd.com` / `demo1234` and shows it on the login page;
- password change is disabled.

**For a real clinic set `DEMO_MODE` to `"0"`**, create the admin account by hand, and replace the demo doctors.

## Deploy (Cloudflare)

```bash
npx wrangler d1 create nst-clinic-db      # put the printed database_id into wrangler.jsonc
npm run db:remote
npx wrangler secret put JWT_SECRET        # long random string
npm run deploy
```

Optional Telegram alert for each online booking: `wrangler secret put TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`.

## Not included yet

- SMS to the patient (needs a paid Bangladeshi SMS gateway).
- Online fee payment (bKash/Nagad merchant account).
- Several staff accounts with different permissions.
