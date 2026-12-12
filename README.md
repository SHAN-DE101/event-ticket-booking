# Event Ticket Booking System (TDD Kata)

A full-stack **Event Ticket Booking System** built using Test-Driven Development (TDD), featuring a RESTful Node.js/TypeScript/Express/Prisma/SQLite backend and a React + Vite + Tailwind CSS single-page application (SPA).

## Features

- **Authentication & Authorization:** User registration (`USER` / `ADMIN` roles), login, and JWT bearer token protection.
- **Event Management (Admin):** Create, update, delete events, and add seats (`+N`), enforcing unique `eventCode` values across creations and updates.
- **Event Discovery & Search:** View upcoming events and filter by name, venue, category (`concert`, `conference`, `sports`, `theatre`), price range, and date range.
- **Transactional Booking & Cancellation:** Atomic database transactions prevent overbooking or booking past events, compute `totalPrice` at booking time, enforce owner-only cancellation prior to event start, return seats upon cancellation, and block duplicate cancellations.

---

## Local Setup & Running the Project

### Prerequisites
- Node.js (v18+ / v20+) and npm
- Git

### 1. Backend Setup (`backend/`)

cd backend
npm install
npx prisma generate
npx prisma db push
npm run dev

The backend runs by default on `http://localhost:4000` (configured via `backend/.env` with `DATABASE_URL` and `JWT_SECRET`).

### 2. Frontend Setup (`frontend/`)

In a second terminal:

cd frontend
npm install
npm run dev

The frontend runs on `http://localhost:5173` and proxies `/api` requests to `http://localhost:4000`.

---

## Running Tests & Coverage

From `backend/`:

npm test

Latest test run summary:
- **Test Suites:** 2 passed, 2 total (`tests/bookingRules.test.ts`, `tests/apiEndpoints.test.ts`)
- **Tests:** 8 passed, 8 total

*(Paste your full `npm test` / Jest coverage output block here once finalized.)*

---

## Application Screenshots

Add screenshots of your running application in action:
1. **Authentication & Event Discovery Dashboard** (`docs/screenshots/dashboard.png`)
2. **Search & Filtering + Ticket Booking Flow** (`docs/screenshots/booking.png`)
3. **My Bookings & Cancellation View** (`docs/screenshots/my-bookings.png`)
4. **Admin Event & Seat Management** (`docs/screenshots/admin.png`)

---

## My AI Usage

### AI Tools Used
- **Gemini** (chat & coding assistance via macOS terminal workflow)

### How AI Was Used
- Brainstormed domain modeling (Prisma schema for `User`, `Event`, and `Booking`) and REST endpoint structure.
- Drafted initial unit/integration tests and transactional service logic (`bookingService.ts`, `eventService.ts`) following Red-Green-Refactor cycles, as well as React + Tailwind SPA components.
- Helped diagnose environment and dependency issues in the terminal (such as Prisma CLI version flags, TypeScript peer dependencies, and `ts-jest` module resolution).

### Reflection on AI Impact
Using AI accelerated boilerplate scaffolding, test setup, and debugging iterations while keeping business rules, transaction boundaries, and edge-case validation explicitly verified by automated tests. Reviewing generated code and running Jest after each change helped catch configuration mismatches early and kept commits focused and transparent.

---

## AI Prompts & Chat History

Unedited conversation exports from AI sessions used for this assessment are stored in the `prompts/` directory at the repository root.
