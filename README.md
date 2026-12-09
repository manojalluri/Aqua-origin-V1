# Aqua Origin — Version 1

This folder holds the **server and admin web panel** (here) and the **Android and iOS farmer app** (folder `mobile/`, see `mobile/README.md`). Both use the same database.

Count-wise prawn prices for farmers, and selling requests that reach the Aqua Origin team directly.

## Run it on a Windows computer

1. Install **Node.js LTS** from https://nodejs.org (version 20.9 or newer).
2. Keep at least 1–2 GB of disk space free.
3. Double-click **`start-windows.bat`**. The first run downloads the packages and takes a few minutes.
4. Open
   - Farmer app: http://localhost:3000
   - Admin dashboard: http://localhost:3000/admin/login
5. The first admin's mobile number and password are in the file **`.env.local`**. Change the password in **Admin → Settings**.

On Mac or Linux: `npm ci && npm run setup && npm run build && npm start`. For development use `npm run dev`.

## First things to do as admin

1. **Settings → Company information**: add the contact phone number (farmers see it for help and password resets).
2. **Price Management → Update Prices**: enter today's real prices and publish. No prices are preloaded.

## Before real farmers use it

`localhost` works only on your own computer. To reach farmers' phones the app must be hosted:

1. Create a PostgreSQL database (Supabase, Neon or your own server).
2. Host the app on a Node.js host (Vercel, Render, Railway, a VPS).
3. Set these environment variables on the host:
   - `DATABASE_URL` — the PostgreSQL connection string (tables are created automatically)
   - `ADMIN_MOBILE`, `ADMIN_PASSWORD` — first Super Admin
   - `COOKIE_SECURE=true` — the site must use HTTPS
4. Turn on database backups.

**Using Supabase:** for `DATABASE_URL` use the **Session pooler** string from the Connect button. Download the certificate from Database settings (SSL Configuration) and paste its whole contents into `DATABASE_CA_CERT`. The app needs no Supabase API keys.

The built-in local database (folder `data/`) is for trying the app, not for production. Serverless hosts such as Vercel need `DATABASE_URL`.

## SMS verification (OTP)

No SMS provider is connected, because that needs a paid account (and DLT registration in India).

| `SMS_PROVIDER` | Behaviour |
|---|---|
| empty (default) | No OTP at sign-up. "Forgot password" and number changes are handled by an admin from the farmer's page. |
| `console` | **Testing only.** Codes are printed in the server window. |
| `webhook` | Codes are POSTed as `{"mobile","code","message"}` to `SMS_WEBHOOK_URL`; point it at your SMS gateway. |

## Rules built into the app

- **Request status:** Submitted → Under Review → Contacted → Accepted → Completed. Admins may skip forward, reject, or reopen a rejected request.
- **Cancellation:** farmers can cancel only before a request is Accepted.
- **"New Requests"** are submitted requests no admin has opened. **"Pending"** are all requests still at Submitted.
- Each request stores a copy of the farmer's details at the time of submission.
- A count with published history cannot be renumbered; deactivate it and add a new one.
- Screens refresh every 8–20 seconds. There are no push or SMS alerts: someone must have the app open to see updates.

## Project layout

```
src/app            pages: farmer (/home, /prices …), admin (/admin …), one API route
src/server         database, schema, sign-in, permissions
src/server/api     business rules: prices, requests, notifications, farmers, reports
src/components     shared interface parts
src/lib            statuses, permissions, formatting
public/icon.svg    placeholder logo — replace with the company logo
src/app/globals.css  brand colours and font (Plus Jakarta Sans, OFL licence in src/app/fonts)
tests/e2e.py       browser test of the five main scenarios and access control
tests/farm_api.py  API and security test for the mobile sign-in and farm features
mobile/            Android and iOS farmer app (Expo / React Native)
```

Admin pages for the mobile app: **Market & Tiger Rates**, **Consultant Calls**, **Farm Content** (articles, advisor answers, water colours, feed charts), **Weather & Moon** (daily pond advice, moon dates, weather warnings) and **Languages**. No market rates or articles are preloaded.

Database tables: `market_rates`, `consultants`, `consultant_calls`, `articles`, `farm_content`, `users`, `farmer_profiles`, `prawn_counts`, `price_lists`, `prawn_prices`, `price_history`, `selling_requests`, `request_events`, `notifications`, `notification_recipients`, `admin_activity_logs`, `company_settings`, plus `sessions`, `otp_codes`, `auth_attempts`.
