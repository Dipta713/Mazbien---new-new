# Changes in this update (Dec 7)

## What was fixed
1. **Client receipts now email the client** (deposit receipt, cart receipt, booking email).
   Cause: Resend's free test mode only delivers to the Resend account owner, so every client email got a 403.
   Fix: `lib/email.ts` now sends client emails through Gmail (the same Google account as the calendar).
   Resend is still used for the owner, or for everyone once `EMAIL_FROM` is set to a verified domain.
2. **Deposit "paid" but calendar still locked**: `app/api/stripe/confirm/route.ts` now checks that the database row
   really changed. If Supabase blocks it (for example a demo assessment you do not own) you now get a clear error.
3. **Calendar never blocks booking**: if Google is down or the token expired, `/api/calendar/slots` shows the normal
   weekday 9-5 times and `/api/calendar/book` still saves the booking and emails the client (no Google event is created).
4. **`/api/calendar/health`**: open it in the browser to see if Google works. `{"ok":true}` = fine; otherwise it shows the Google error.
5. **Product images**: lessons and certificates now have a local illustration (`public/shop/*.svg`) that shows
   if the Unsplash photo fails to load. No emojis anywhere.
6. **`supabase/migrations/005_deposit_and_bookings.sql`**: adds `deposit_status` and the `consultations` table to the repo
   (they existed in the live database but were never saved here). Safe to run twice.

## Already in the project (nothing to build)
- Contact form -> saved in Supabase and emailed to `OWNER_EMAIL` (`app/api/contact/route.ts`)
- Address and `info@mazbienintellihub.ca` mailto link on home, footer and contact (`lib/links.ts`)
- Shopping cart + Stripe checkout (`lib/cart.ts`, `app/api/cart/*`)
- AI meeting notes from a pasted transcript (`app/api/ai/transcript`) and AI weekly report (`app/api/ai/weekly-report`)

## Google token rule (important)
Make the refresh token with BOTH scopes: calendar AND gmail.send. Gmail sending needs the second one.
While the Google app is in "Testing" the token expires after 7 days. When `/api/calendar/health` shows `invalid_grant`:
OAuth Playground -> new refresh token -> paste into `GOOGLE_REFRESH_TOKEN` in Vercel -> Redeploy.

## Supabase to run (SQL Editor, in order, each is safe to run twice)
001_schema.sql, 002_receipts.sql, 003_ai_summary.sql, 004_ai_features.sql, 005_deposit_and_bookings.sql
