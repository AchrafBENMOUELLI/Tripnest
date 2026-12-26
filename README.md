<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/banner-dark.svg">
    <img src="docs/readme/banner-light.svg" alt="TripNest" width="100%">
  </picture>
</h1>

A travel platform where travelers find **stays and local experiences**, book them, and organize them into **trips** with a day-by-day plan. Hosts manage their listings and bookings from their own dashboard, and admins manage users, content and the list of countries.

TripNest is a **local training project**. It runs entirely on your machine, and payments and emails are simulated, not real. It starts with Tunisia and Morocco and is built to add more countries, each with its own currency.

[![CI](https://github.com/AchrafBENMOUELLI/Tripnest/actions/workflows/ci.yml/badge.svg)](https://github.com/AchrafBENMOUELLI/Tripnest/actions/workflows/ci.yml) ![Stack](https://img.shields.io/badge/NestJS-12-E0234E) ![Stack](https://img.shields.io/badge/Next.js-16-000000) ![Stack](https://img.shields.io/badge/PostgreSQL-17-336791) ![Stack](https://img.shields.io/badge/Prisma-7-2D3748)

---

## Features

### Travelers
- **Search** stays and experiences by place, dates, number of guests, country, destination and price (in the country's currency), with the results on a **map** (OpenStreetMap, no API key).
- **Listing pages**: photos, host, details, a map of where it is, reviews with the host's replies, and a booking card that shows the price night by night (normal, weekend and seasonal nights) and the total.
- **Book** with an availability check: dates already taken can't be booked twice, and experiences can't go over their group size.
- **Simulated payment**: pay to confirm a booking, or cancel it. The refund follows the listing's **cancellation policy**, shown on the listing page and the booking card ("Free cancellation until 12 May"); the cancel button shows the exact amount before you confirm.
- **Trips with friends**: group bookings into a trip, see every day at a glance, add notes, and invite friends by email. Friends see the trip and can add their own bookings to it; the owner can remove them, and they can leave.
- **Favorites**, **reviews** after a confirmed booking, and a **profile** with a photo you upload.
- **Toast messages** after every action (booking paid, trip saved, friend added, days closed...), in the page's language, with Undo when you remove a favorite.

| | |
|---|---|
| <img src="docs/readme/screenshots/search.jpg" alt="Search results with filters and a map of Tunisia and Morocco"> | <img src="docs/readme/screenshots/listing.jpg" alt="Listing page of the Blue door suite in Sidi Bou Said"> |
| **Search** with filters and the results on a map | **Listing page** with photos, host, reviews and booking |

### Hosts
- **Dashboard** with revenue (per currency), upcoming bookings and average rating.
- **Earnings**: per year, what was paid, refunded and kept, with a bar per month and a table per month and per listing (each currency apart). A payment counts in the month it was paid, a refund in the month of the cancellation, so a past month never changes. **Download CSV** gives one line per booking with money moving that year, in the website's language (French uses `;` and decimal commas, as French Excel expects).
- **Listings**: create, edit, hide/show and delete stays and experiences. Upload photos (JPG, PNG or WebP, up to 5 MB) and place the listing on a map.
- **Cancellation policy** per listing: Flexible (full refund up to 1 day before check-in), Moderate (full refund up to 5 days before, then 50%) or Strict (50% up to 7 days before, then nothing). When the host or an admin cancels, the traveler always gets everything back. The dashboard's revenue counts only what wasn't refunded.
- **Weekend and seasonal prices** for stays: a higher price for Friday and Saturday nights, and seasons ("Summer, 1 July to 31 August") with their own price per night. A season's price beats the weekend price; bookings already made keep their total.
- **Calendar**: see each month's bookings and close days (holidays, repairs). Closed days can't be booked and the listing leaves the search for those dates.
- **Guest reviews**: read the reviews of your listings and answer them publicly.
- **Bookings received**, with the option to cancel one.

| | |
|---|---|
| <img src="docs/readme/screenshots/dashboard.jpg" alt="Host dashboard with revenue, upcoming bookings, listings and rating"> | <img src="docs/readme/screenshots/earnings.jpg" alt="Host earnings page with totals and a bar per month"> |
| **Dashboard** with revenue and what is coming up | **Earnings** per month, with CSV export |

### Admins
- **Users**: change roles, delete accounts.
- **Listings** and **reviews** moderation: reviews held by the review check (a link, or insulting or spam according to the local AI) wait on the admin's Reviews page to be published or deleted.
- **Countries and destinations**: add, edit and delete them. A new country appears on the site right away, with its own currency.

| | |
|---|---|
| <img src="docs/readme/screenshots/admin-reviews.jpg" alt="Admin reviews page with held and published reviews"> | <img src="docs/readme/screenshots/admin-places.jpg" alt="Admin page listing countries and destinations with forms to add more"> |
| **Reviews**: the ones held by the check wait here | **Countries and places**, each country with its currency |

### Everyone
- Sign up as a traveler or a host, sign in, and reset a forgotten password.
- **Email confirmation**: after signing up you're signed in at once, and a link arrives by email in your language (English, French or Arabic). Until you open it you can browse, save favorites and edit your profile, but not book or publish a listing; a strip under the header reminds you, with "Send again" (once a minute). Each link works once, for 24 hours. Accounts created before this feature count as confirmed.
- **Sign-in limits**: after 5 wrong passwords for one email, that email is locked for 1 minute (even the right password waits), and 20 failed sign-ins from one address lock that address for 1 minute. The sign-in page says how many seconds are left, in the three languages. A successful sign-in clears the count.
- **Two-step sign-in** (optional, from the profile): after the password, a 6-digit code from a free authenticator app (Google Authenticator, Microsoft Authenticator, 2FAS…). Turn it on by scanning a QR code; 10 recovery codes are shown once, each signs you in once if the phone is lost. Turning it off or making new recovery codes asks for a code. 5 wrong codes lock the codes for 15 minutes. Someone who lost both phone and codes asks an admin, who can turn it off from the users page. Every change is announced in the bell and by email.
- **Three languages**: English, French and Arabic (right to left), from the language menu in the header or the footer. The choice is remembered. Admin pages stay in English.
- **Dark mode**: Light, Dark or Same as my device (the default), from the theme menu in the header, the phone menu or the footer. The choice is remembered, pages open in the right theme without a flash, and the map dims with it.
- **Reading settings**: an Accessibility menu in the header, the phone menu and the footer makes the site easier to read: bigger text (Large or Extra large), wider spacing between lines, words and letters, and an easy-to-read font (Atkinson Hyperlegible; Arabic keeps its own). Every page fits the screen at the biggest settings, on phones too. The choice is remembered and applied before the page shows; "Back to normal" undoes everything.
- **Messages between traveler and host**: every booking has its own conversation, opened from "Message the host" on your bookings or "Message the guest" on a host's bookings, and listed on the Messages page. Messages, "…is typing" and "Seen" appear live (socket.io), with an envelope in the header counting unread messages and a toast when one arrives on another page. Nobody else can read it, admins included. You can write until 30 days after the stay or the cancellation; after that it stays readable. A message still unread after 10 minutes, while its reader isn't on the site, sends them one email (one per conversation until they open it).
- **Notification bell** in the header: what other people did that concerns you (a booking request on your listing, a payment, a cancellation, a friend adding you to a trip, a new review, an answer to your review, a review held for admins, two-step sign-in turned on or off). Unread count, mark one or all as read, checked every 30 seconds, and a toast when something new arrives.
- Responsive design that works on phones, tablets and desktops.

| | |
|---|---|
| <img src="docs/readme/screenshots/dark.jpg" alt="Listing page in dark mode with the price for 4 nights and the cancellation deadline"> | <img src="docs/readme/screenshots/arabic.jpg" alt="Home page in Arabic, right to left"> |
| **Dark mode**, with the price night by night | **Arabic**, right to left (English and French too) |
| <img src="docs/readme/screenshots/two-step.jpg" alt="Two-step sign-in page asking for the 6-digit code"> | <p align="center"><img src="docs/readme/screenshots/phone-normal.jpg" alt="Listing page on a phone" width="45%"> <img src="docs/readme/screenshots/phone-reading.jpg" alt="The same page with extra large text, wider spacing and the easy-to-read font" width="45%"></p> |
| **Two-step sign-in** with an authenticator app | **On a phone**, normal and with the reading settings |

---

## Tech stack

| Part | Technology |
|---|---|
| Backend API | [NestJS 12](https://nestjs.com) (TypeScript, ESM), `@nestjs/authentication` (JWT), `@nestjs/authorization` (roles), Zod validation |
| Database | PostgreSQL 17 in Docker, [Prisma 7](https://www.prisma.io) ORM |
| Frontend | [Next.js 16](https://nextjs.org) (App Router, Server Components, Server Actions), React 19 |
| Live updates | [socket.io](https://socket.io) for messages, "…is typing" and "Seen" |
| UI | [Tailwind CSS 4](https://tailwindcss.com), [shadcn/ui](https://ui.shadcn.com) on Base UI, lucide icons |
| Code quality | SonarQube (local, Docker) with test coverage |
| AI | Search in your own words, "What guests say" review summaries and a review check, with a free local model ([Ollama](https://ollama.com), llama3.2): nothing paid, nothing leaves the machine |
| Automation | [n8n](https://n8n.io) workflows (booking, trip and review-reply emails, daily report, unpaid bookings, unread messages), Mailpit as a local inbox |
| Monitoring | `/health`, `/ready` (`@nestjs/terminus`), `/metrics` (`prom-client`), Prometheus, Grafana |
| Tests | Vitest: unit tests (backend and frontend) and feature tests of the whole API against PostgreSQL, run by GitHub Actions |

---

## Project structure

```
Tripnest/
├── docker-compose.yml      PostgreSQL (port 5433), SonarQube ("quality"), Prometheus + Grafana ("monitoring"),
│                           n8n + Mailpit ("automation")
├── automation/n8n/         n8n workflows (JSON)
├── monitoring/             Prometheus config, Grafana data source and dashboard
├── sonar-project.properties  SonarQube analysis settings
├── scripts/sonar.mjs       tests with coverage + SonarQube analysis in one command
├── scripts/n8n.mjs         loads the n8n workflows (or runs one now)
├── tripnestbackend/        NestJS API (port 3000)
│   ├── prisma/             schema, migrations, seed data
│   ├── src/modules/        auth, users, countries, destinations, listings, bookings,
│   │                       calendar, trips, reviews, messages, notifications,
│   │                       earnings, uploads, automation, ai
│   ├── src/observability/  health, readiness and metrics
│   └── test/               feature tests (the real API + a test database)
└── tripnestfrontend/       Next.js website (port 3001)
    └── src/
        ├── app/            pages: (public), (auth), (traveler), provider, admin
        ├── components/     UI components (shadcn/ui in components/ui)
        └── lib/            API client, session, server actions, helpers
```

---

## Getting started

### Requirements

**To run TripNest** (website, API, database):

| Tool | Why | Get it |
|---|---|---|
| **Node.js 22** or newer | Runs the API and the website | https://nodejs.org |
| **Docker Desktop** | Runs the PostgreSQL database (image `postgres:17-alpine`, about 420 MB, downloaded automatically) | https://www.docker.com/products/docker-desktop |
| **Git** | To clone the project | https://git-scm.com |

The maps load their tiles from OpenStreetMap, so they need an internet connection (everything else runs offline). Uploaded photos are saved in `tripnestbackend/uploads/`.

**Optional, only for the extra features.** TripNest works without them; each feature stays off until you set it up:

| Feature | What you need | Disk space | Section |
|---|---|---|---|
| Search in your own words, "What guests say", the review check | [Ollama](https://ollama.com) + the model: `ollama pull llama3.2` | about 2 GB (model) | [Free local AI](#free-local-ai-ollama) |
| Emails, daily report, unpaid booking reminders, unread message emails | Docker images `n8nio/n8n` and `axllent/mailpit`, downloaded by `docker compose --profile automation up -d` | about 2.5 GB | [Automation](#automation-n8n--mailpit) |
| Monitoring dashboard | Docker images `prom/prometheus` and `grafana/grafana`, downloaded by `docker compose --profile monitoring up -d` | about 2.3 GB | [Monitoring](#monitoring-prometheus--grafana) |
| Code quality analysis | Docker images `sonarqube:community` and `sonarsource/sonar-scanner-cli` | about 4 GB | [Code quality](#code-quality-sonarqube) |

Everything is free and runs on your computer: no account, no API key, no paid service.

### 1. Clone the repository
```bash
git clone https://github.com/AchrafBENMOUELLI/Tripnest.git
cd Tripnest
```

### 2. Start the database
```bash
docker compose up -d
```
This starts PostgreSQL on port **5433**, so it doesn't conflict with a PostgreSQL already installed on port 5432.

### 3. Set up the backend
```bash
cd tripnestbackend
cp .env.example .env
```
Open `.env` and set `JWT_SECRET` and `MFA_ENCRYPTION_KEY` (it encrypts the two-step sign-in keys) to two different long random values. Run this once for each:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"
```
Then install the dependencies, create the tables and load the demo data:
```bash
npm install
npm run db:migrate
npm run db:seed
npm run start:dev
```
The API runs on **http://localhost:3000**.

> If `npm install` crashes with an `edgesOut` error (a bug in npm 10.9), run `npx npm@11 install` instead.

### 4. Set up the frontend
In a second terminal:
```bash
cd tripnestfrontend
cp .env.example .env.local
npm install
npm run dev
```
The website runs on **http://localhost:3001**.

### 5. Optional: more demo data
For a fuller site (more hosts, travelers, listings, reviews and bookings), in `tripnestbackend`:
```bash
npm run db:seed:demo
```
It only adds rows: your own accounts and data are kept. See [Demo accounts](#demo-accounts).

### Already have the project? After a `git pull`
New features can add packages and database changes. Run this after pulling, in this order:
```bash
docker compose up -d                  # the database must be running

cd tripnestbackend
npm install                           # new packages (also regenerates the Prisma client)
npx prisma migrate deploy             # applies new database changes, keeps your data
npm run db:map                        # once: puts the demo listings on the map (skips any already placed)

cd ../tripnestfrontend
npm install
```
Then restart the API (`npm run start:dev`) and the website (`npm run dev`).

- **`migrate deploy`, not `db:reset`:** deploy only adds what's new. `npm run db:reset` deletes all data and reloads the demo data.
- **New settings** appear in the `.env.example` files with an explanation. A missing optional setting just leaves its feature off; nothing breaks.
- If the API fails with an error about a missing column (`reviewSummary`, `reminderSentAt`...), the migrations weren't applied: run `npx prisma migrate deploy`.

---

## Demo accounts

All demo accounts use the password **`password123`**.

| Role | Email | Start at |
|---|---|---|
| Traveler | `traveler@tripnest.tn` | http://localhost:3001/trips |
| Host | `provider@tripnest.tn` | http://localhost:3001/provider/dashboard |
| Admin | `admin@tripnest.tn` | http://localhost:3001/admin/users |

The seed data includes Tunisia (TND) with 6 destinations and 9 listings, Morocco (MAD) with Marrakech, a sample trip with two bookings, a review and a favorite. Dar Fatma has a strict cancellation policy and the Medina riad a moderate one (the others are flexible). The Medina riad also has a weekend price (TND 200 on Friday and Saturday nights) and a summer season (TND 240 a night, 1 July to 31 August 2027).

For a fuller site, add the **demo data** on top: `cd tripnestbackend && npm run db:seed:demo`. It adds two hosts (`leila@tripnest.tn`, `youssef@tripnest.ma`), eight travelers (`ines@example.com`, `mehdi@example.com`...), 18 more listings (Marrakech included), 37 reviews and bookings in every state. It only adds rows, so your own accounts and data are kept; running it twice does nothing.

---

## What is simulated

This project is for training, so a few things are simulated:

| Feature | How it works here |
|---|---|
| **Payments** | Clicking **Pay** marks the booking as paid and confirmed. No card, no payment provider. |
| **Emails** | Booking emails and reports are sent by n8n to Mailpit, a local inbox (see [Automation](#automation-n8n--mailpit)). The email confirmation link is also printed there, on a line starting with `[email to …] Confirm your email`, so it works when n8n is off. "Forgot password" doesn't send an email. The reset link is printed in the terminal where the API runs, on a line starting with `[simulated email to …]`. Copy it into your browser. |
| **Photos** | Uploaded photos (listings, profiles) are saved on your machine in `tripnestbackend/uploads/`, not in a cloud storage. The demo listings and destinations use links to free photos from Wikimedia Commons. |

---

## Useful commands

Backend (`tripnestbackend/`):

| Command | What it does |
|---|---|
| `npm run start:dev` | Start the API and restart it on code changes |
| `npm run db:up` | Start the database container |
| `npm run db:migrate` | Apply database migrations |
| `npm run db:seed` | **Erase all data** and reload the demo data |
| `npm run db:map` | Put the demo listings on the map (only fills listings without a location) |
| `npm run db:studio` | Open Prisma Studio to browse the database |
| `npm test` | Run the unit tests |
| `npm run test:e2e` | Run the feature tests (needs the database running) |
| `npm run typecheck` | Check the TypeScript types |
| `npm run lint` | Check the code |

Frontend (`tripnestfrontend/`):

| Command | What it does |
|---|---|
| `npm run dev` | Start the website in development mode |
| `npm run build` | Production build |
| `npm test` | Run the unit tests |
| `npm run lint` | Check the code |
| `npm run typecheck` | Check the TypeScript types |

---

## API overview

All routes are under `http://localhost:3000`. Signed-in requests send `Authorization: Bearer <token>`. The token comes from `/auth/login` and is valid for one day.

| Area | Main routes | Who |
|---|---|---|
| Health | `GET /health`, `GET /ready`, `GET /metrics` | Public |
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/login/code` (second step), `GET /auth/me`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `POST /auth/verify-email` (the link), `POST /auth/verify-email/resend` (signed in) | Public / signed in |
| Two-step sign-in | `GET /auth/two-factor`, `POST /auth/two-factor/setup`, `/confirm`, `/disable`, `/recovery-codes`; `DELETE /users/:id/two-factor` | Signed in / admin |
| Countries | `GET /countries`, `GET /countries/:slug`, `POST`, `PATCH /:id`, `DELETE /:id` | Public / admin |
| Destinations | `GET /destinations?country=`, `GET /destinations/:slug`, `POST`, `PATCH /:id`, `DELETE /:id` | Public / admin |
| Listings | `GET /listings?type=&q=&country=&destination=&checkIn=&checkOut=&guests=&minPrice=&maxPrice=`, `GET /listings/:id`, `GET /listings/mine`, `POST`, `PATCH /:id`, `DELETE /:id` | Public / host |
| Prices | `GET /listings/:id/quote?checkIn=&checkOut=` (a stay's price night by night), `GET /listings/:id/seasons`, `POST /listings/:id/seasons`, `DELETE /listings/:id/seasons/:seasonId` | Public / host (own listings) |
| Calendar | `GET /listings/:id/calendar?month=2027-04`, `POST /listings/:id/blocks`, `DELETE /listings/:id/blocks/:blockId` | Host (own listings) |
| Photos | `POST /uploads/photos` (multipart, field `file`), files served at `GET /uploads/<name>` | Signed in / public |
| Earnings | `GET /earnings?year=2026` (per currency: totals, 12 months, listings), `GET /earnings/export?year=2026&lang=fr` (CSV) | Host (own listings) |
| Bookings | `POST /bookings`, `GET /bookings/mine`, `GET /bookings/received`, `POST /bookings/:id/pay`, `GET /bookings/:id/refund` (what cancelling now gives back), `POST /bookings/:id/cancel`, `PATCH /bookings/:id/trip` | Signed in / host |
| Trips | `GET /trips`, `GET /trips/:id`, `POST`, `PATCH /:id`, `DELETE /:id`, `POST /:id/members`, `DELETE /:id/members/:userId` | Signed in (owner, or member to read and leave) |
| Reviews | `GET /reviews?listingId=`, `POST /reviews`, `GET /reviews/mine`, `DELETE /reviews/:id`, `GET /reviews/received`, `PUT /reviews/:id/reply`, `DELETE /reviews/:id/reply`, `GET /reviews/flagged`, `PUT /reviews/:id/approve` | Public / signed in / host / admin |
| Notifications | `GET /notifications`, `GET /notifications/unread-count`, `POST /notifications/:id/read`, `POST /notifications/read-all` | Signed in (own only) |
| Messages | `GET /messages` (conversations), `GET /messages/unread-count`, `GET/POST /bookings/:id/messages`, `POST /bookings/:id/messages/read`, `POST /messages/live-pass` (one-use pass for the live connection, socket.io namespace `/live`) | Traveler or host of the booking |
| Users | `PATCH /users/me`, `GET/PUT/DELETE /users/me/favorites/:listingId`, `GET /users`, `PATCH /users/:id/role`, `DELETE /users/:id` | Signed in / admin |

---

## Testing

| Suite | What it checks | Where |
|---|---|---|
| **Backend unit tests** (205) | Earnings (the month a payment or a refund counts in, a new year in between, currencies apart, the CSV and its formula guard), Messages (who can read and write, when a conversation closes, the sending limit, who is due an email), booking prices and rules (closed days, weekend and seasonal prices included), refunds per cancellation policy, sign-in and its limits, two-step sign-in, email confirmation links, password reset, role checks, input validation, n8n events and key, reading searches in plain words, checking review summaries, the review check, who gets each notification, the Ollama client. A fake database, so they run in seconds | `tripnestbackend/src/**/*.spec.ts` |
| **Backend feature tests** (146) | Every feature through the real API and a real PostgreSQL database: host earnings and the CSV (own money only, refunds coming off), messages with real socket.io clients (live messages, typing and "Seen" reach the two people only, passes work once, a deleted account is disconnected, the unread-message emails), sign-up and email confirmation (no booking or listing before it), sign-in limits, two-step sign-in (codes computed like an authenticator app, and the package's own checks on the database store), search with dates, bookings and payment, weekend and seasonal prices, cancellation policies and refunds, trips and trip sharing, reviews, held reviews and host replies, notifications, the host calendar, photo uploads, map points, favorites, host listings, admin, health and metrics, the n8n endpoints, AI search when Ollama is off | `tripnestbackend/test/*.e2e-spec.ts` |
| **Frontend unit tests** (101) | Reading settings (the saved choice and the script that applies it), the earnings chart's axis, conversations (each message once, "Seen", day groups), price formatting per currency, the theme choice and the script that applies it before the page shows, adding a seasonal price, cancellation deadlines and what a host keeps after a refund, dates and "5 minutes ago", the calendar month grid, search filters, booking statuses, pagination, the API client, search by description, language detection, the three dictionaries having the same texts, translated API errors, toasts after a redirect, which paths the proxy handles | `tripnestfrontend/src/**/*.test.ts` |

The feature tests use their **own database, `tripnest_test`**, which they create and reseed automatically. Your data in the `tripnest` database is never touched.

### Run everything before pushing
With the database running (`docker compose up -d`):

```bash
# Backend
cd tripnestbackend
npm run lint && npm run typecheck && npm test && npm run test:e2e && npm run build

# Frontend
cd ../tripnestfrontend
npm run lint && npm run typecheck && npm test && npm run build
```

### Continuous integration
[GitHub Actions](.github/workflows/ci.yml) runs the same checks on every push and pull request, in three parallel jobs: backend (lint, types, unit tests, build), backend feature tests (with a PostgreSQL service), and frontend (lint, types, unit tests, build). The result shows as a ✓ or ✗ next to each commit on GitHub.

---

## Code quality (SonarQube)

SonarQube runs locally in Docker and analyzes both apps: bugs, vulnerabilities, code smells, duplication and test coverage.

**First time only**
1. Start it: `docker compose --profile quality up -d`, then wait about a minute.
2. Open http://localhost:9000 and sign in with `admin` / `admin`. SonarQube asks you to choose a new password.
3. Create a token: **My Account → Security → Generate Tokens**, type *Global Analysis Token*. Put it in a `.env` file next to `docker-compose.yml`:
   ```
   SONAR_TOKEN=squ_...
   ```
   This file is git-ignored, so the token never reaches GitHub.

**Each analysis** (with the database running, for the feature tests):
```bash
node scripts/sonar.mjs              # runs the tests with coverage, then the analysis (~5 min)
node scripts/sonar.mjs --skip-tests # re-analyze using the last coverage reports
```
Then open http://localhost:9000/dashboard?id=tripnest. The settings are in [sonar-project.properties](sonar-project.properties).

To stop SonarQube: `docker compose --profile quality stop`.

---

## Monitoring (Prometheus + Grafana)

The API exposes its health and metrics; Prometheus collects them every 15 seconds and Grafana shows them on a ready-made dashboard. Everything stays on your machine.

| URL | What it is |
|---|---|
| http://localhost:3000/health | Is the API process up? |
| http://localhost:3000/ready | Can the API reach the database? (503 if not) |
| http://localhost:3000/metrics | Raw metrics for Prometheus |
| http://localhost:9090 | Prometheus (query the metrics, see targets under *Status → Targets*) |
| http://localhost:3002 | Grafana: the **TripNest API** dashboard opens directly, no sign-in needed to view |

**Start it** (with the API running, `npm run start:dev`):
```bash
docker compose --profile monitoring up -d
```
Then use the site for a minute and watch the dashboard. To edit dashboards, sign in to Grafana with `admin` / `admin` (it asks for a new password).

**The dashboard shows:**
- **Overview:** API up/down, requests per second, share of server errors, 95th-percentile response time, new bookings, failed sign-ins.
- **Traffic:** requests by status code, response times (p50 / p95 / p99), busiest and slowest routes.
- **TripNest activity:** bookings created, paid and cancelled; successful and failed sign-ins.
- **API process:** CPU, memory and event-loop lag of Node.js.

The dashboard is a file, [monitoring/grafana/dashboards/tripnest-api.json](monitoring/grafana/dashboards/tripnest-api.json). After editing it, restart Grafana: `docker compose --profile monitoring restart grafana`. Prometheus' settings are in [monitoring/prometheus/prometheus.yml](monitoring/prometheus/prometheus.yml).

To stop: `docker compose --profile monitoring stop`.

---

## Free local AI (Ollama)

### Search in your own words

On the home page, the **Describe it** tab takes one sentence, for example *"a riad in Morocco from 10 to 14 May for 2"*, and opens the results with the matching filters (country, dates, guests, price, stay or experience). The filters show as chips, so you can see what was understood and remove any.

<p align="center"><img src="docs/readme/screenshots/home.jpg" alt="The Describe it tab on the home page with the sentence: a riad in Morocco from 10 to 14 May for 2, under 900 MAD a night" width="80%"></p>

It's **free**: the sentence is read by [Ollama](https://ollama.com), a model running on your own computer. No account, no API key, nothing leaves the machine.

**Set it up once:**
1. Install Ollama from https://ollama.com and download the model (about 2 GB):
   ```bash
   ollama pull llama3.2
   ```
2. In `tripnestbackend/.env`:
   ```
   OLLAMA_URL=http://localhost:11434
   OLLAMA_MODEL=llama3.2
   ```
3. Restart the API.

Without Ollama (or with `OLLAMA_URL` empty), the tab says the feature is off and the normal search works as usual.

**How it stays reliable with a small model:** the model only proposes; the API checks. Plain code reads what it can be sure of (TripNest's places, "for 4", "under 200", "this weekend", "3 nights"), the model fills the fuzzy rest ("10 to 14 May", stay or activity), and its values are kept only if the sentence actually mentions them, so it can't invent dates or a destination. The rules are in [search-interpreter.ts](tripnestbackend/src/modules/ai/search-interpreter.ts), with tests built from real wrong answers of the model.

The first search after a while can take a minute: Ollama loads the model into memory, then keeps it for 30 minutes and answers in about a second.

### What guests say

Each listing with at least 2 reviews gets a **What guests say** box above its reviews: what guests liked in one or two sentences, any common complaint, and up to three highlights ("Comfortable bed", "Passionate guide").

- It's written **in the background** by the same local model, after a review is added or deleted, so nobody waits for it. When the API starts, it also catches up on listings whose summary is missing or out of date (for example reviews added while Ollama was off).
- **Checked like the search:** a summary must talk about what the reviews say, or it gets one more try and then none is shown (no summary beats a wrong one). A highlight must be praise taken from the reviews, from the part before any "but" or "though", so a complaint like "the group was too big" never becomes a highlight. The rules and their tests are in [review-summary.ts](tripnestbackend/src/modules/ai/review-summary.ts).

### Review check

New reviews are checked before they stay public:

- A review with a **link or an email address** is held at once (plain code, works without Ollama). The traveler is told it will appear after a check.
- The local model reads every other review **in the background** and holds the ones that insult or threaten someone, or are spam. Honest complaints stay published, even harsh 1-star ones ("dirty room, rude host, never again").
- **Checked like the rest:** the model must quote the words that break the rules, and the quote must really be in the review, or the review stays published. Rules and tests: [review-check.ts](tripnestbackend/src/modules/ai/review-check.ts).
- A held review is hidden from the listing, its rating, "What guests say" and the host. Its author sees "waiting for a check" on **My bookings**; the admin publishes or deletes it on **Admin > Reviews**, where the reason is shown.
- With Ollama off, reviews stay published and are read the next time the API starts with Ollama on.

---

## Automation (n8n + Mailpit)

[n8n](https://n8n.io) runs four workflows. Their emails go to **Mailpit**, a local inbox: nothing is really sent, and everything stays on your machine.

| Workflow | When | What it does |
|---|---|---|
| **Emails** | A booking is created, paid or cancelled; a friend is added to a trip; a host answers a review; two-step sign-in is turned on or off; someone signs up or asks for a new confirmation link | Bookings: emails the traveler and the host (request received, receipt, cancellation with refund if it was paid). Trips: emails the friend who was added, with a link to the trip. Reviews: emails the review's author the host's first answer (editing it later sends nothing). Account: emails the user when two-step sign-in is turned on or off (saying so when an admin did it), and the link to confirm a new account's email, in English, French or Arabic (the website's language at sign-up) |
| **Daily report** | Every day at 8:00 | Emails the admin yesterday's numbers: bookings, payments, revenue per currency, new reviews (low ratings highlighted), new accounts |
| **Unpaid bookings** | Every hour | A booking still unpaid after 24 h gets one reminder; after 72 h it's cancelled and its dates are freed |
| **Unread messages** | Every 5 minutes | A message unread for 10 minutes, whose reader isn't on the site, emails the reader once per conversation (the API decides who is due: `GET /automation/unread-messages`) |

| URL | What it is |
|---|---|
| http://localhost:8025 | Mailpit: every email sent by the workflows |
| http://localhost:5679 | n8n: the workflows and each run's details (create your local n8n account on the first visit) |

**Set it up once:**
1. Put the same key in `.env` (repo root) and `tripnestbackend/.env`, plus the webhook URL in `tripnestbackend/.env`:
   ```bash
   # generate a key:
   node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"
   ```
   ```
   # .env (repo root)
   AUTOMATION_API_KEY=<the key>
   # tripnestbackend/.env
   AUTOMATION_API_KEY=<the key>
   N8N_WEBHOOK_URL=http://localhost:5679/webhook/tripnest-events
   ```
2. Start n8n and Mailpit, load the workflows, and (re)start the API so it reads the new settings:
   ```bash
   docker compose --profile automation up -d
   node scripts/n8n.mjs
   cd tripnestbackend && npm run start:dev
   ```

**Try it:** book something on the site, pay, then cancel, and watch the emails arrive in Mailpit. To run the scheduled workflows now instead of waiting:
```bash
node scripts/n8n.mjs run report    # the daily report
node scripts/n8n.mjs run unpaid    # reminders and expiries
```
With the demo data (`npm run db:seed:demo`), the unpaid run has a booking to remind and one to expire.

**How it connects:**
- The API posts an event to n8n after each booking change (`N8N_WEBHOOK_URL`). With the variable empty (tests, CI) nothing is sent, and n8n being down never breaks a booking.
- n8n calls the API's `/automation/*` routes (unpaid bookings, mark reminded, expire, daily report) with the `x-automation-key` header. Without the key they answer 401; with no key configured they're closed.
- The workflows are JSON files in [automation/n8n/workflows](automation/n8n/workflows). `node scripts/n8n.mjs` imports and publishes them; re-running it updates them. If you change a workflow in the n8n editor, export it over its file (n8n menu **⋯ → Download**), or the next import replaces your edits.
- The reminder and expiry delays are at the top of the **Decide** node in *TripNest: unpaid bookings*. The daily report goes to `TRIPNEST_ADMIN_EMAIL` and the schedule's time zone is `N8N_TIMEZONE`, both in [docker-compose.yml](docker-compose.yml).

To stop: `docker compose --profile automation stop`.

---

## Adding a new country

No code change is needed:
1. Sign in as the admin and open **Countries & places** (`/admin/places`).
2. Add the country with its 2-letter code (for example `FR`) and its currency (for example `EUR`).
3. Add its destinations.

Hosts can then list stays and experiences there, and their prices are shown in that country's currency.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| The site shows "We couldn't load…" | Check that Docker Desktop is running and the API is started (`npm run start:dev`). |
| `npm install` fails with `edgesOut` | Use `npx npm@11 install`. |
| Port 3001 opens another app | Another program uses that port. Open `http://localhost:3001` (not `127.0.0.1`), or stop the other program. |
| The API refuses to start because of `JWT_SECRET` | The secret must be at least 32 bytes. Generate one with the command in step 3. |
| The API refuses to start because of `MFA_ENCRYPTION_KEY` | Add it to `tripnestbackend/.env` (at least 32 characters, generated like `JWT_SECRET`). Changing it later makes the stored two-step keys unreadable: everyone who turned it on must be turned off by an admin and set it up again. |

---

## Credits

The destination and listing photos come from [Wikimedia Commons](https://commons.wikimedia.org) and are used under their free licenses. Authors and licenses are listed on the site's **Photo credits** page (`/credits`).

---

## License

The code is under the [MIT license](LICENSE): you can use, change and share it, as long as you keep the copyright notice. The photos keep their own licenses (see [Credits](#credits)).

<p align="center">
  <img src="docs/readme/footer.svg" alt="" width="100%">
  <br><sub>Built with free tools only: Next.js, NestJS, PostgreSQL and Ollama.</sub>
</p>
