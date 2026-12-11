# Travel Planning & Booking Platform

Software Project I, Winter 2026. Travellers search and book flights and hotels, pay with Stripe, plan
trips day by day with a budget, and share stories on a blog. Airline and hotel moderators manage their
own provider; administrators manage accounts, providers and reported content.

| Part | Stack |
|---|---|
| Backend | NestJS 11, MongoDB Atlas (Mongoose), Stripe, Swagger UI |
| Frontend | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4 |

## Contents

1. [Setup](#setup)
2. [First run: data and accounts](#first-run-data-and-accounts)
3. [Trying each role](#trying-each-role)
4. [Configuration](#configuration)
5. [Tests and checks](#tests-and-checks)
6. [Architecture](#architecture)
7. [Requirement coverage](#requirement-coverage)
8. [Troubleshooting](#troubleshooting)
9. [Team, Git workflow and documents](#team-git-workflow-and-documents)

## Setup

**You need:** Node.js 20 or newer, access to the team's MongoDB Atlas cluster (or a local MongoDB
replica set, see [Troubleshooting](#troubleshooting)), Stripe **test** keys, and an FXRatesAPI key.

### 1. Backend (port 4000)

```bash
cd backend
npm install
cp .env.example .env     # fill it in (see Configuration)
npm run seed             # official reference data + the admin account
npm run start:dev
```

- API: http://localhost:4000/api
- Swagger UI: http://localhost:4000/api/docs

Optional: `npm run seed:flights` adds sample airlines and flights. It is idempotent; preview it with
`npm run seed:flights -- --dry-run`.

### 2. Frontend (port 3000)

In a second terminal:

```bash
cd frontend
npm install
cp .env.example .env.local   # BACKEND_URL and the Stripe publishable key
npm run dev
```

Open **http://localhost:3000**. Use exactly `localhost`, not the "Network" address Next.js prints
(see [login problems](#troubleshooting)). The UI kit and design rules are at http://localhost:3000/ui.

## First run: data and accounts

1. `npm run seed` loads the official countries, cities, airports, currencies and attractions
   (GEN-12) and creates the administrator from `ADMIN_EMAIL` / `ADMIN_PASSWORD` (ACC-18). The seed
   never changes an existing admin's password.
2. Log in at http://localhost:3000/login as the admin. You land on `/admin`.
3. **Airlines and hotels** (`/admin/providers`): create an airline and a hotel, then a moderator for
   each. Moderators get a temporary password.
4. Log in as each moderator. You are asked to choose a new password first (ACC-07a), then:
   - **Airline moderator** (`/moderator/airline`): set the baggage and cancellation policies, then add
     flights with cabins, prices and seats.
   - **Hotel moderator** (`/moderator/hotel`): set check-in/out times and the cancellation policy, add
     rooms, and open availability dates.
5. Register a traveller at `/register`. Flights and hotels now appear in search.

## Trying each role

| Role | Where | What to try |
|---|---|---|
| Guest | `/`, `/flights`, `/hotels`, `/itineraries/explore`, `/blog` | Search, read; any booking, like or comment asks to log in and returns to the same page |
| Traveller | `/flights` → `/flights/book` → `/checkout/...` | Book a flight or hotel, pay with test card `4242 4242 4242 4242`, download the e-ticket, cancel with a refund |
| Traveller | `/bookings`, `/itineraries`, `/blog/new`, `/account` | My bookings, trip plans with budgets, posts, profile and password |
| Airline moderator | `/moderator/airline` | Flights, cabins, policies, passenger lists with CSV export, cancel a flight |
| Hotel moderator | `/moderator/hotel` | Rooms, availability, blocked dates, room status calendar, reservations |
| Administrator | `/admin` | Accounts, providers, all bookings, reports and moderation, audit log |

## Configuration

`backend/.env` (template: `backend/.env.example`; never commit it):

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | Atlas connection string (shared privately by the team leader) |
| `JWT_ACCESS_SECRET` | Long random string for signing access tokens |
| `FRONTEND_URL` | `http://localhost:3000` (CORS) |
| `COOKIE_SECURE` | `false` for local development over `http://`, `true` behind HTTPS |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | The administrator created by `npm run seed` |
| `PLATFORM_CURRENCY` | Single platform currency for all prices (PAY-04), e.g. `USD` |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Stripe **test** keys |
| `FXRATES_API_KEY` | FXRatesAPI key for budget conversion (ITN-18) |
| `SEED_DATA_DIR` | Optional folder with the official CSV files |

Session and lockout values (`ACCESS_TOKEN_TTL_MIN`, `SESSION_IDLE_TIMEOUT_MIN`, `MAX_FAILED_LOGINS`,
`LOCKOUT_MINUTES`) default to the values in the requirements.

`frontend/.env.local` (template: `frontend/.env.example`):

| Variable | Purpose |
|---|---|
| `BACKEND_URL` | Where the backend runs, default `http://localhost:4000` |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe **publishable** test key for the card form (never the secret key) |

To receive Stripe webhooks locally: `stripe listen --forward-to localhost:4000/api/payments/webhook`
and put the printed `whsec_…` in `STRIPE_WEBHOOK_SECRET`. Without it, checkout still confirms
bookings through the payment sync endpoint.

## Tests and checks

```bash
cd backend
npm test            # unit tests
npm run test:e2e    # end-to-end: flight bookings and payments, hotels, itinerary image privacy
npm run lint

cd ../frontend
npm run lint
npm run typecheck
npm run build
```

The end-to-end tests start a temporary in-memory MongoDB, so they need no database access.

## Architecture

```
backend/   NestJS modular monolith: one module per area under src/modules
frontend/  Next.js App Router: pages in src/app, shared UI kit in src/components/ui
docs/      work split, conventions and per-area notes
```

**Backend modules:** auth, users, admin, audit, notifications, media, reference-data, flights,
flight-bookings, payments, hotels, hotel-bookings, itineraries, exchange-rates, blog. Cross-cutting
rules live in `src/common`: global authentication and role guards, validation, one error format,
pagination and ID serialisation.

**How the frontend talks to the backend:** the browser only calls Next.js. `next.config.ts` forwards
`/api/*` and `/uploads/*` to the backend, so the backend's httpOnly cookies are first-party. Client
Components use `src/lib/api/client.ts` (renews an expired session once and retries); Server Components
use `src/lib/api/server.ts`.

**Authentication design** (ACC-04 to ACC-08, ACC-19):

- Tokens never reach JavaScript: a 15-minute access token and a 7-day refresh token, both in
  `httpOnly`, `SameSite` cookies; the refresh cookie is limited to `/api/auth`.
- Every login creates a server-side session, so logout, suspension, password changes and the
  30-minute idle timeout take effect immediately. Refresh tokens are stored hashed and rotate.
- Five failed logins lock the account for 15 minutes. Passwords are bcrypt hashes.
- A temporary password (`mustChangePassword`) blocks everything except changing it.

**Rendering strategy** (project description, section 9):

| Page | Strategy |
|---|---|
| Published blog post, author page, public itinerary | ISR (cached, rebuilt at most every 60 s) |
| Blog list and search, public itinerary search, flight and hotel search | Dynamic SSR |
| Blog editor, itinerary editor | Dynamic SSR + Client Components |
| Likes and comments, checkout, forms | Client Components |
| My bookings, private itineraries, moderator and admin dashboards | Dynamic SSR behind `RequireAuth` |

## Requirement coverage

All mandatory requirements in the official workbook are implemented. Requirement IDs appear in commit
messages, pull requests, Swagger summaries and code comments.

| Area | Requirements | Backend module | Frontend |
|---|---|---|---|
| Accounts and auth | ACC-01 to ACC-12, ACC-19 | `auth`, `users` | `/register`, `/login`, `/account`, `/change-password` |
| Administration | ACC-13 to ACC-18, GEN-07, GEN-09, GEN-10 | `admin`, `audit` | `/admin/*`, Report buttons on posts, comments, reviews and itineraries |
| Flights | FLT-01 to FLT-30 | `flights`, `flight-bookings` | `/flights`, `/flights/book`, `/moderator/airline/*` |
| Hotels | HTL-01 to HTL-24 | `hotels`, `hotel-bookings` | `/hotels`, `/moderator/hotel/*` |
| Payments | PAY-01 to PAY-04 | `payments` | `/checkout/[type]/[id]`, `/bookings`, `/confirmation/...` |
| Itineraries | ITN-01 to ITN-26 | `itineraries`, `exchange-rates` | `/itineraries/*` |
| Blog | BLG-01 to BLG-12 | `blog` | `/blog/*`, `/authors/[id]` |
| General | GEN-01 to GEN-17 | `notifications`, `media`, `reference-data`, `common` | Notifications, UI kit, responsive layout |

Optional bonus features (email verification, seat selection, itinerary PDF and others) are not part of
this release.

## Troubleshooting

| Problem | Cause and fix |
|---|---|
| Backend logs `read ECONNRESET` | The network blocks MongoDB (common on university Wi-Fi). Use a phone hotspot or VPN, or run a local MongoDB: `mkdir -p ~/mongo-data && mongod --dbpath ~/mongo-data --replSet rs0`, then `mongosh --eval 'rs.initiate()'`, then `MONGODB_URI=mongodb://localhost:27017/travel?replicaSet=rs0` and `npm run seed`. |
| Login succeeds but you are sent back logged out | The browser rejected the cookie. Set `COOKIE_SECURE=false` in `backend/.env` and open `http://localhost:3000` (not 127.0.0.1 or the Network address). |
| Admin login refused | Run `npm run seed`. If the admin already existed, its original password still applies. |
| Next.js: "different slug names for the same dynamic path" | Two route folders at the same level use different parameter names. After pulling a fix, delete `frontend/.next` and restart `npm run dev`. |
| `npm run test:e2e`: "Port … already in use" | A test database from an interrupted run is still alive: `pkill -f mongodb-memory-server`, then run again. |
| Checkout says card payment is not set up | Add `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` to `frontend/.env.local` and restart the frontend. |

## Team, Git workflow and documents

- Work split: [backend](docs/WORK_SPLIT.md) and [frontend](docs/FRONTEND_WORK_SPLIT.md); team leader: Kenzie.
- Git: `main` holds milestone releases, `develop` integrates finished work. New work goes on short-lived
  branches from `develop` (`feature/<REQ-ID>-<description>`, `fix/…`), merged by pull request after the
  team leader's review. Commits follow Conventional Commits and name requirement IDs.
- AI use is logged in [`AI_PROMPTS.txt`](AI_PROMPTS.txt).

| Document | Contents |
|---|---|
| [`docs/CONVENTIONS.md`](docs/CONVENTIONS.md) | Backend conventions: modules, errors, pagination, cross-module hooks |
| [`frontend/README.md`](frontend/README.md) | Frontend conventions, UI kit, design rules, API client |
| [`docs/P3_BOOKING_PAYMENTS.md`](docs/P3_BOOKING_PAYMENTS.md) | Flight booking, payments and refunds |
| [`docs/P5_ITINERARIES_FRONTEND.md`](docs/P5_ITINERARIES_FRONTEND.md) | Itinerary and budget frontend |
| [`docs/PERSON6B_ADMIN_MODERATION_API.md`](docs/PERSON6B_ADMIN_MODERATION_API.md) | Administration and moderation API |
