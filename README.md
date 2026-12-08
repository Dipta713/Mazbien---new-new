# Mazbien IntelliHub: AI Training Needs Assessment

A web app where a small business signs in with Google, answers a short tap-to-choose questionnaire about its departments and AI use, and receives a suggested training package plus add-ons, each with a plain-language reason. Only consultants can approve a recommendation or call the consultant-only AI routes (checked in the route and by RLS).
With: The consultant pages and consultant-only AI routes are a prototype stand-in for Mazbien's separate consultant system, and are restricted to the consultant role (checked in the route and by RLS).

- **Live:** https://mazbien-new-new.vercel.app
- **Repo:** https://github.com/Dipta713/Mazbien---new-new
- **Course:** ENTR 3360 (Mount Royal University), client: Mazbien IntelliHub, Calgary

---

## 1. Stack and how the parts fit

| Layer | Tool | What it does here |
|---|---|---|
| Frontend | Next.js 14 (App Router), React 18, Tailwind, lucide-react | Pages in `app/`, shared components in `components/` |
| Backend | Next.js API routes (`app/api/**/route.ts`) | Every call to a paid or secret-holding service runs on the server, never in the browser |
| Database + Auth | Supabase (Postgres + Auth + Row Level Security) | Google sign-in, all tables, role checks |
| Hosting | Vercel (+ Cloudflare for the custom domain DNS) | Auto-deploys from `main`; runs the two cron jobs in `vercel.json` |
| Calendar | Google Calendar + Google Meet API | Reads consultant availability, creates events and Meet links |
| Directions | Geoapify | Travel time to the Mazbien office for in-person meetings |
| Email | Resend (owner and verified-domain mail) and Gmail API (client mail) | Booking, deposit and cart receipts, contact form |
| Payments | Stripe Checkout | $100 consultation deposit and shop cart (test mode) |
| AI summary | Anthropic API | "Write my summary with AI" on the client's assessment |
| AI notes / report | OpenRouter (free models) | Meeting-notes from a transcript, weekly report for the owner |
| Meeting note-taker | Recall.ai | Bot joins Google Meet calls and returns a transcript |

Flow: browser -> Next.js page -> (if it needs a secret or an outside service) `/api/...` route -> Supabase / third party. Supabase RLS is the last line of defence, so even a buggy route cannot return another client's data.

## 2. Install and run locally

Requires Node 18+ and a Supabase project.

```bash
git clone https://github.com/Dipta713/Mazbien---new-new.git
cd Mazbien---new-new
npm install
cp .env.example .env.local     # Windows: copy .env.example .env.local
# fill in .env.local (section 3)
npm run dev                    # http://localhost:3000
```

Other scripts: `npm run build`, `npm run start`, `npm run lint`.

## 3. Environment variables

Names only. **Never commit values.** `.env.local` is in `.gitignore`; `.env.example` holds placeholders only. On Vercel set them under Project -> Settings -> Environment Variables, then redeploy.

| Variable | Used for | Where to get it |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL (public) | Supabase -> Project Settings -> API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public anon key (safe in browser because RLS protects data) | Same page |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only admin access for cron jobs. Bypasses RLS, so never prefix with `NEXT_PUBLIC_` | Same page |
| `GOOGLE_CLIENT_ID` | Google OAuth app for Calendar and Gmail | Google Cloud Console -> Credentials |
| `GOOGLE_CLIENT_SECRET` | Same OAuth app | Same |
| `GOOGLE_REFRESH_TOKEN` | Lets the server act on the consultant's calendar and send Gmail. **Needs both** `calendar` and `gmail.send` scopes | Google OAuth Playground (see section 8) |
| `CONSULTANT_CALENDAR_ID` | Which calendar is checked and booked | Google Calendar -> Settings -> Integrate calendar |
| `GMAIL_SENDER` | Address client emails are sent from | The Google account that owns the refresh token |
| `RESEND_API_KEY` | Owner emails and contact form | resend.com -> API Keys |
| `EMAIL_FROM` | From-address once a domain is verified in Resend | Resend -> Domains |
| `OWNER_EMAIL` | Receives contact messages and the weekly report | Mazbien owner's email |
| `GEOAPIFY_API_KEY` | Travel-time lookup (`/api/directions`) | myprojects.geoapify.com |
| `OFFICE_ADDRESS` | Destination for in-person directions | Mazbien office address |
| `STRIPE_SECRET_KEY` | Deposit and shop checkout (use a `sk_test_` key unless going live) | Stripe -> Developers -> API keys |
| `ANTHROPIC_API_KEY` | "Write my summary with AI" | console.anthropic.com |
| `ANTHROPIC_MODEL` | Optional model override | Anthropic Console model list |
| `OPENROUTER_API_KEY` | Meeting notes and weekly report | openrouter.ai/keys |
| `OPENROUTER_MODEL_TRANSCRIPT`, `OPENROUTER_MODEL_REPORT` | Optional model overrides | openrouter.ai/models |
| `RECALL_API_KEY` | AI note-taker bot | recall.ai dashboard |
| `RECALL_REGION` | Must match the region in your Recall dashboard URL (e.g. `us-east-1`) | Recall dashboard |
| `CRON_SECRET` | Long random string. Vercel Cron sends it as `Authorization: Bearer ...`; the cron routes reject anything else | Generate your own |

If a key is missing the feature fails gracefully (friendly message, details in the server log under `[integration] FAILED`) instead of crashing the page.

## 4. Database setup and seed data

In Supabase -> SQL Editor, run in this order (each file is safe to run twice):

| Order | File | What it does |
|---|---|---|
| 1 | `supabase/migrations/001_schema.sql` | Tables, foreign keys, RLS policies, helper functions `is_consultant()` / `owns_assessment()` |
| 2 | `supabase/migrations/002_receipts.sql` | Receipt fields |
| 3 | `supabase/migrations/003_ai_summary.sql` | `assessments.ai_summary` |
| 4 | `supabase/migrations/004_ai_features.sql` | Meeting summary, weekly reports |
| 5 | `supabase/migrations/005_deposit_and_bookings.sql` | `deposit_status`, `consultations` |
| 6 | `supabase/migrations/006_recall_bot.sql` | Note-taker bot fields |
| 7 | `supabase/seed/01_reference_data.sql` | Departments, questions + options, packages, add-ons, rules |
| 8 | `supabase/seed/02_demo_data.sql` | Synthetic businesses with answers, recommendations and choices (all `is_demo = true`) |
| 9 | `supabase/seed/04_make_consultant.sql` | Promotes your account to `consultant` (sign in once first; edit the email inside the file) |

To wipe and reload demo data: run `03_reset_demo_data.sql`, then `02_demo_data.sql`. It deletes only rows linked to `is_demo = true` organizations.

**All demo data is synthetic.** No real Mazbien client data is in the repo or database.

**Supabase Auth settings** (Authentication -> URL Configuration): Site URL = your production URL; Redirect URLs include `http://localhost:3000/**` and `https://mazbien-new-new.vercel.app/**`. Enable the Google provider with your Google client ID and secret.

**Roles:** `profiles.role` is `client` (default on first sign-in) or `consultant`. Change a role with `04_make_consultant.sql` or by editing the row in Supabase.

## 5. Deployment

1. Push to `main`. Vercel builds and deploys automatically.
2. Environment variables live in Vercel (section 3). After changing one, redeploy.
3. `vercel.json` registers two cron jobs: `/api/cron/weekly-report` (Mondays 15:00 UTC) and `/api/cron/schedule-bots` (daily 13:00 UTC). Both require `CRON_SECRET`.
4. Custom domain: add the domain in Vercel -> Domains, then in Cloudflare create the DNS records Vercel shows (CNAME for `www`, A/CNAME for the apex). Set the Cloudflare proxy to "DNS only" while Vercel issues the certificate. Add the new domain to the Supabase redirect URLs and the Google OAuth authorised redirect list.

## 6. Where the logic lives

| What | File |
|---|---|
| Route protection (redirects signed-out users from `/assessment`, `/dashboard`, `/consultant`) | `middleware.ts` |
| Supabase clients (browser, server, admin) | `lib/supabase/` |
| Add-on recommendation rules (loaded from the `recommendation_rules` table first, this file is the fallback) | `lib/recommend.ts` |
| Package scoring: points per package from `package_fit_rules`, highest wins, tie goes to the cheaper package | `lib/packageFit.ts` |
| Price and total calculation | `lib/quote.ts` |
| Cart and shop products | `lib/cart.ts`, `lib/products.ts` |
| Google Calendar (slots, booking, Meet link, token refresh) | `lib/googleCalendar.ts` |
| Email sending (Gmail and Resend) and templates | `lib/email.ts`, `lib/emailTemplates.ts` |
| AI meeting-note prompt | `lib/meetingPrompt.ts` |
| Recall.ai bot | `lib/recall.ts` |
| Structured integration logging | `lib/integrationLog.ts` |
| Assessment wizard (client questionnaire) | `app/assessment/Wizard.tsx` |
| Client assessment page (plan, total, deposit, booking, AI summary) | `app/assessment/[id]/` |
| Client dashboard and messages | `app/dashboard/` |
| Consultant list, review panel, notes, approve, transcript | `app/consultant/` |
| Shop and cart pages | `app/shop/`, `app/cart/` |

### API routes

| Method | Path | What it does | Who can call it |
|---|---|---|---|
| GET | `/api/calendar/slots` | Free 30-min weekday slots, 9-5 Calgary time | Signed-in client, deposit paid |
| POST | `/api/calendar/book` | Re-checks the slot, creates the event and Meet link, emails the client | Signed-in client, deposit paid, future time |
| GET | `/api/calendar/health` | Shows whether the Google token works | Anyone (returns status only) |
| POST | `/api/directions` | Travel time to the office (transit, falls back to driving) | Signed-in user |
| POST | `/api/stripe/deposit` | Creates the $100 Stripe Checkout session | Signed-in client |
| POST | `/api/stripe/confirm` | Verifies payment, saves receipt, emails the client | Signed-in client |
| POST | `/api/cart/checkout`, `/api/cart/confirm` | Shop checkout and confirmation | Signed-in user |
| POST | `/api/contact` | Saves a contact message and emails the owner | Anyone |
| POST | `/api/ai/summary` | Client-facing AI summary of a submitted assessment (30 s cooldown, 400 token cap) | Owner of the assessment |
| POST | `/api/ai/meeting-notes`, `/api/ai/transcript` | Notes from a pasted or Recall transcript | Consultant only |
| POST | `/api/ai/weekly-report` | Weekly stats report on demand | Consultant only |
| GET | `/api/cron/weekly-report`, `/api/cron/schedule-bots` | Scheduled jobs | Vercel Cron with `CRON_SECRET` |

## 7. What the code enforces regardless of what the AI says

- Package and add-on recommendations come from database rules, not from an AI model, so two similar clients get the same result.
- The AI summary only receives business name, industry, team size, departments and the question/answer pairs. Never the client's email, user ID or prices.
- Booking requires login, a paid deposit and a future, still-free slot, checked on the server immediately before the event is created.
- Only consultants can approve a recommendation or call the consultant-only AI routes (checked in the route and by RLS).
- AI text is always labelled and says a consultant reviews everything before it is final.

## 8. Known issues and next steps

**Google Calendar token expires every 7 days.** While the Google Cloud OAuth app is in "Testing" status, the refresh token dies after 7 days and the booking page shows "We could not load the consultant's calendar right now." To fix:
1. Open `/api/calendar/health` on the live site. If it shows `invalid_grant`, the token expired.
2. Go to Google OAuth Playground, use your own client ID and secret, authorise both the `calendar` and `gmail.send` scopes, and exchange for a new refresh token.
3. Paste it into `GOOGLE_REFRESH_TOKEN` in Vercel and redeploy.

Permanent fix: in Google Cloud Console -> OAuth consent screen, change publishing status from Testing to **In production** so tokens stop expiring.

While the token is down the app does not break: slots fall back to plain weekday 9-5 times, bookings still save, and the client still gets an email (without a Google event).

Other known limits:
- Stripe is in test mode. Real payments need live keys and business verification.
- Resend only delivers to the account owner until a domain is verified, so client email goes through Gmail.
- The Recall.ai note-taker bot only starts once a meeting begins, so you will see no transcript before then.
- Recommendation rules are rule-based on purpose (see Feedback Response 3). Adding many more questions or free multi-select choices makes the rule tables hard to maintain.
- Demo data answers were picked randomly, so some combinations are not realistic.

**Next steps:** move the Google OAuth app to production, verify an email domain, add client history and comparison of repeat assessments, use AI to help write or maintain recommendation rules as the catalogue grows, add automated tests.
