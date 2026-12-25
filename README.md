# Sehat Desk: campus clinic appointments

CSC337 Advanced Web Technologies, Lab Final Term Exam

**Muhammad Huzaifa, FA23-BCS-113**

A Next.js frontend for the Campus Resource Booking Service. My variant is 3 mod 4 = **3**: the resource is a **clinic slot**, the booking is an **appointment**, and the API answers 409 when the **slot is already taken**.

- Live site: https://awt-labfinal.vercel.app
- Live health check: https://awt-labfinal.vercel.app/api/health
- Live API: https://awt-labfinal-api.vercel.app/api/v1/resources

## Run it

You need Node.js 20.9 or newer.

```bash
npm install
npm --prefix booking-api install
cp .env.example .env.local      # then set NEXTAUTH_SECRET
npm run api                     # terminal 1: booking API on port 4000
npm run dev                     # terminal 2: website on port 3000
```

Test users from the exam paper: `student1` / `pass1234` and `staff1` / `pass1234`.

## Tests

```bash
npx playwright install chromium   # first time only
npm test                          # Jest, then Playwright
npm --prefix booking-api test     # tests of the API itself
```

Playwright builds the site and starts its own API and website on ports 4100 and 3100.

## Where each question is answered

| Question | Files |
| --- | --- |
| Q1 Pages, layout, rendering | [src/app](src/app), [DECISIONS.md](DECISIONS.md) |
| Q2a TanStack Query, optimistic update, 409 | [useCreateAppointment.ts](src/hooks/useCreateAppointment.ts), [AppointmentList.tsx](src/components/AppointmentList.tsx), [BookingForm.tsx](src/components/BookingForm.tsx) |
| Q2b NextAuth, middleware, server role check | [auth.ts](src/lib/auth.ts), [middleware.ts](src/middleware.ts), [staff/page.tsx](src/app/staff/page.tsx), [staff route](src/app/api/staff/bookings/%5Bid%5D/route.ts) |
| Q3 Tests | [tests/unit](tests/unit), [tests/e2e](tests/e2e), [evidence/tests.png](evidence/tests.png) |
| Q4 Health check | [health/route.ts](src/app/api/health/route.ts), [evidence/health-live.txt](evidence/health-live.txt) (200), [evidence/health-down.txt](evidence/health-down.txt) (503) |
| Q4 Logging with correlation id | [middleware.ts](src/middleware.ts), [route.ts](src/lib/route.ts), [evidence/logs.txt](evidence/logs.txt) |
| Screenshots | [evidence/screenshots](evidence/screenshots) |

## The booking API

[booking-api](booking-api) is my lab mid project (Express, SQLite, JWT, Socket.IO). The lab final paper gives a different contract from the one I built in the mid, so I added it as a second set of routes on the same database and rules:

| Final exam endpoint | Difference from the midterm |
| --- | --- |
| `POST /api/v1/auth/login` | Takes `username` instead of an email. `student1` means `student1@cui.edu.pk`. |
| `GET /api/v1/resources`, `/resources/:id` | Public, with search and pagination. The midterm list needed a login. |
| `POST /api/v1/bookings` | Answers 422 for invalid input. The midterm answered 400. |
| `GET /api/v1/bookings/mine` | Only for students. |
| `PATCH /api/v1/bookings/:id/status` | Only for staff. |
| `GET /api/v1/bookings` | Not in the paper. The staff desk needs it, and the midterm had it as `GET /api/appointments`. |

Other changes to the midterm code:

- The booking rules moved to [bookings.js](booking-api/src/bookings.js), so the old and new routes share them. "Slot already taken" is still enforced by the unique index in the database.
- The database calls are asynchronous now, because the database can be on another server.
- The seed data has more slots and the two test users from the paper.
- Every request is logged with its correlation id.
- The old HTML page is gone, because this Next.js site replaces it.

The original midterm tests still pass ([midterm.test.js](booking-api/test/midterm.test.js)).

**Database.** Locally the data is saved in `booking-api/clinic.db`; delete that file to start again. On Vercel the API uses [Turso](https://turso.tech), a hosted SQLite database. My first deployment used an SQLite file there too, but Vercel runs several copies of the API and each had its own file, so a booking could be missing after a refresh. With one shared database, every copy sees the same bookings, and the unique index still allows only one appointment per slot.

**Slots.** The API adds slots for the next four working days by itself, so the list never runs out. To see the 409 message, book a slot and then book the same one again: it is listed under "Taken when last checked".

Socket.IO from the midterm runs only locally, because Vercel functions do not keep connections open.

## Deploy to Vercel

Both parts come from this one repository, as two Vercel projects. Deploy the API first, because the website reads the slots while it builds.

| Project | Root directory | Environment variables |
| --- | --- | --- |
| API | `booking-api` | `JWT_SECRET`, `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` (the last two are added by the Turso integration) |
| Website | repository root | `API_BASE_URL` (URL of the API project), `NEXTAUTH_SECRET` |

`NEXTAUTH_URL` is only needed locally. On Vercel, NextAuth takes the address from the request.
