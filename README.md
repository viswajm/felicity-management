# Felicity Event Management System

A full-stack MERN application for managing Felicity fest events, participant registrations, merchandise sales, organizer accounts, and administrative workflows.

---

## Table of Contents

1. [Tech Stack Overview](#tech-stack-overview)
2. [Operational Notes](#operational-notes)
3. [Backend Dependencies](#backend-dependencies)
4. [Frontend Dependencies](#frontend-dependencies)
5. [Key Features](#key-features)
6. [Architecture & Design](#architecture--design)
7. [Local Setup Instructions](#local-setup-instructions)

---

## Operational Notes

- **Organizer accounts & contact email**: When an Admin creates an organizer account, `User.email` (the login email) is initialized from the lowercased `contactEmail` provided in the form, while `OrganizerProfile` also stores its own `contactEmail` field for public display.
- **Local file storage**: Uploaded files (payment proofs, profile images, event images) are stored on disk via Multer's `diskStorage` adapter inside `backend/uploads/` (`uploads/profile-images`, `uploads/event-images`, `uploads/payment-proofs`, 5 MB image-only limit).
- **Participant classification**: `participantType` (`IIIT` or `Non-IIIT`) is derived automatically from the registration email domain (`@iiit.ac.in`, `@students.iiit.ac.in`, `@research.iiit.ac.in`) and cannot be overridden manually.
- **Admin provisioning**: Admin accounts are seeded via `npm run seed:admin` using `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `backend/.env`. There is no Admin self-registration flow.
- **Event status lifecycle**: Event statuses (`Published → Ongoing → Completed`) are derived from `startDate`/`endDate` relative to server time at query time via `syncEventStatuses()`, with no background cron job required.

---

## Tech Stack Overview

| Layer    | Technology                  |
|----------|-----------------------------|
| Database | MongoDB (Atlas)             |
| Backend  | Node.js + Express.js        |
| Frontend | React 19 (Vite)             |
| Auth     | JWT (jsonwebtoken + bcrypt) |
| Realtime | Socket.IO                   |

---

## Backend Dependencies

### Runtime & Framework

| Library | Version | Role |
|---------|---------|---------------|
| `express` | ^5.2.1 | Industry-standard Node.js web framework. Minimal overhead, excellent middleware support, and straightforward REST API design make it the natural choice for the MERN stack. |
| `mongoose` | ^9.1.5 | MongoDB ODM that provides schema validation, relationship population (`.populate()`), and middleware hooks. Replaces raw `mongodb` driver with structured models, reducing data integrity bugs. |
| `dotenv` | ^17.2.3 | Loads environment variables from a `.env` file at runtime, keeping secrets (JWT secret, DB URI, email credentials) out of source code and enabling environment-based configuration for MongoDB Atlas and production deployments. |
| `cors` | ^2.8.6 | Enables Cross-Origin Resource Sharing so the Vite dev server (port 5173) can talk to the Express backend (port 5000) without browser blocking. Both Express and Socket.IO restrict `origin` to `FRONTEND_URL` (trailing slashes stripped; defaults to `http://localhost:5173`). |
| `nodemon` | ^3.1.11 (dev) | Watches for file changes and restarts the server automatically during development. Eliminates manual restarts and accelerates the dev loop. |

### Authentication & Security

| Library | Version | Role |
|---------|---------|---------------|
| `bcrypt` | ^5.1.1 | Implements adaptive password hashing (native `bcrypt`). Ensures no plaintext passwords are stored by automatically handling salt generation and secure hash comparison. |
| `jsonwebtoken` | ^9.0.2 | Signs and verifies JWTs for stateless authentication. Used to protect all non-public routes. Tokens (expiry configurable via `JWT_EXPIRES_IN`, defaulting to `7d`) and role-based claims (`role`, `sub`) power the three-role access control system without requiring server-side session storage. |

### File Handling & Storage

| Library | Version | Role |
|---------|---------|---------------|
| `multer` | ^1.4.5-lts.1 | Multipart form-data middleware for Express. Handles file uploads for payment proofs, profile images, and event images. Configured with `diskStorage` to write files to `backend/uploads/` subdirectories, with file-type filters to reject non-image submissions. Files are served statically by Express via `app.use('/uploads', express.static('uploads'))`. |

### Communication

| Library | Version | Role |
|---------|---------|---------------|
| `nodemailer` | ^8.0.1 | Sends transactional emails (registration confirmations, organizer credentials, password reset outcomes) via SMTP. Supports attachments, HTML bodies, and CID-based inline images — used to embed QR codes and attach `.ics` calendar files to confirmation emails. Falls back to console placeholder logging when `EMAIL_HOST`/`EMAIL_USER`/`EMAIL_PASSWORD` are unset. |
| `socket.io` | ^4.8.3 | Provides WebSocket-based bidirectional communication for the real-time discussion forum. Each event's forum is isolated in a named Socket.IO room (`event-forum-<eventId>`), eliminating polling and delivering instant message delivery. |

### Data & Search

| Library | Version | Role |
|---------|---------|---------------|
| `qrcode` | ^1.5.4 | Generates QR code DataURLs (base64 PNG) stored directly on `Registration` documents. The payload includes `ticketId`, `eventId`, and `participantId` as a JSON string, enabling the QR scanner to validate attendance without an extra DB lookup. |
| `fuse.js` | ^7.1.0 | Fuzzy search library used server-side in `eventController.js` to match and rank events returned by `Event.find(query)` across `title`, organizer name/email, `tags`, and `description`. Supports approximate/typo-tolerant matching without requiring MongoDB Atlas Search or a dedicated search index. |

---

## Frontend Dependencies

### Core

| Library | Version | Role |
|---------|---------|---------------|
| `react` + `react-dom` | ^19.2.0 | Powers the frontend SPA with React 19's improved concurrent rendering and the `use` hook. Its component-based architecture maps cleanly to the feature-rich UI (dashboards, modals, forms, tabs). |
| `react-router-dom` | ^7.13.0 | Declarative client-side routing with `<Route>`, `<Link>`, and `useNavigate`. Enables the multi-page SPA structure (dashboard, browse events, organizer detail, etc.) and role-based `<ProtectedRoute>` wrappers without full page reloads. |
| `axios` | ^1.13.5 | HTTP client with automatic JSON serialisation, response interceptors, and a configurable base URL. A single `api/axios.js` instance attaches the JWT `Authorization` header to every request via an interceptor, avoiding repetition across all API calls. |
| `vite` | ^7.2.4 (dev) | Next-generation build tool with near-instant HMR and ESM-native bundling. Significantly faster than Create React App for development iteration. Configured with `@vitejs/plugin-react` for Fast Refresh. |

### Realtime & Scanning

| Library | Version | Role |
|---------|---------|---------------|
| `socket.io-client` | ^4.8.3 | Client counterpart to the backend Socket.IO server. Used in `DiscussionForum.jsx` to join event-specific rooms and receive/send messages in real time without polling. |
| `html5-qrcode` | ^2.3.8 | Browser-based QR code scanner using the device camera (via `getUserMedia`). Used in the organizer attendance flow to scan participant QR tickets, decode the JSON payload, and mark attendance without requiring a native app. |

### Linting & Types

| Library | Purpose |
|---------|---------|
| `eslint` + `eslint-plugin-react-hooks` + `eslint-plugin-react-refresh` | Enforces React best practices and catches hook rule violations during development. |
| `@types/react` + `@types/react-dom` | TypeScript type definitions for IDE intellisense even in a JSX-only project. |

---

## Key Features

### 1. Paid Order & Merchandise Payment Approval Workflow

Paid events and merchandise orders use manual payment verification instead of an external payment gateway, ensuring stock (for paid merchandise) is only decremented and QR codes are only issued after an organizer approves the uploaded payment proof.

**Implementation:**
- Participant uploads a payment proof image (via `multer` to `backend/uploads/payment-proofs/`) after registering for a paid event (`registrationFee > 0`). The registration starts with `paymentApprovalStatus: 'Pending'`.
- The organizer sees pending orders in `OrganizerEventDetail.jsx` and can **Approve** or **Reject**. (The backend endpoint `PATCH /organizers/registrations/:registrationId/payment-approval` also accepts an optional `remark` field; the current UI sends `{ decision }`.)
- On **Approve**: the registration is atomically claimed, merchandise stock is decremented using MongoDB `$inc` with a floor guard (`stockQuantity: { $gte: requestedQty }`) via `adjustMerchandiseStock()`, a `ticketId` and QR code are created via `qrcode`, and a confirmation email with CID-embedded QR and an `.ics` calendar attachment is sent via `nodemailer`.
- On **Reject**: the order is marked `paymentApprovalStatus: 'Rejected'`, `paymentStatus: 'Failed'`, and `status: 'Rejected'`, clearing any ticket/QR fields. The participant can re-upload a payment proof from the event detail page (no rejection email is sent).
- For **free** merchandise (`registrationFee === 0`), stock is decremented and the ticket/QR are generated immediately at registration.
- Custom registration forms and event eligibility/dates are locked once `registrationCount > 0` (and disabled in `EditEvent.jsx` whenever `status !== 'Draft'`).

**Design Choices:**
- Atomic `$inc` with a stock floor guard prevents race conditions when multiple approvals (or free merchandise registrations) happen simultaneously.
- For paid orders, QR is generated *only after approval*, not at purchase time.
- Stock for paid merchandise is decremented at approval time, not reservation time, to avoid holding stock for unconfirmed orders.

---

### 2. QR Scanner & Attendance Tracking

QR-based check-in links attendance directly to each registration record for timestamped, auditable entries without duplicate check-ins.

**Implementation:**
- Each approved/confirmed registration has a QR code whose payload is `JSON.stringify({ ticketId, eventId, participantId })`.
- The organizer opens `AttendanceTab.jsx` which activates `html5-qrcode` to scan via the device camera (or upload a QR image / look up tickets manually).
- On scan, the decoded payload is sent to `POST /organizers/events/:eventId/scan-qr`, which validates the ticket belongs to the event, checks for duplicates, sets `attended: true` and `attendanceTimestamp` on the `Registration` document, and appends an entry to `attendanceAuditLog`.
- Duplicate scans return a clear error with the original `attendanceTimestamp`.
- Manual override (`PATCH /organizers/registrations/:registrationId/attendance-override`) allows organizers to mark/unmark attendance with a reason recorded in `Registration.attendanceAuditLog` (entries contain `action`, `performedBy`, `reason`, and `timestamp`).
- The attendance tab shows live counts and supports CSV export (`GET /organizers/events/:eventId/attendance-csv`).

**Design Choices:**
- `html5-qrcode` works entirely in-browser without a backend scanning service, keeping the system self-contained.
- Attendance data and audit history live on the `Registration` model (not a separate collection) for simpler joins and consistent exports.
- A 2-second cooldown after each successful scan in `AttendanceTab.jsx` prevents accidental double scans.

---

### 3. Real-Time Discussion Forum

Per-event discussion forums keep participant Q&A, announcements, and moderation inside the platform instead of external chat groups.

**Implementation:**
- Each event uses the `Message` collection keyed by `event` (`Event` ref). Messages store `author` (`User` ref), `content`, `parentMessage` (for threaded replies), `isPinned`, `isAnnouncement`, `reactions` (emoji → user ID array map), and an `isDeleted` soft-delete flag.
- `DiscussionForum.jsx` authenticates its Socket.IO connection with the JWT token, joins `event-forum-<eventId>` (validated server-side in `backend/server.js`), and listens for `new-message`, `message-deleted`, `message-pinned`, `message-announcement`, and `reaction-updated` events.
- Posting a message sends `POST /events/:eventId/forum/messages` (persisting to MongoDB), and the controller emits `new-message` to the room so connected clients update instantly.
- Authors, the event's organizer, and Admins can soft-delete messages via `DELETE /events/:eventId/forum/messages/:messageId`, emitting `message-deleted`. Organizers can also pin messages and post announcements.
- The forum is shown on the Event Detail page for both participants and organizers.

**Design Choices:**
- Hybrid REST + Socket.IO: REST handles persistence and auth; Socket.IO handles delivery. This avoids losing messages if a client briefly disconnects.
- Soft deletes preserve audit trails for moderation records.
- Socket.IO rooms isolate traffic per event; a single server instance handles all events efficiently.

---

### 4. Organizer Password Reset Workflow

Organizer accounts are managed centrally rather than through self-service password resets, creating an auditable approval trail.

**Implementation:**
- Organizers submit a reset request (with an optional reason) via their Profile page → `POST /organizers/request-password-reset`. This creates a `PasswordResetRequest` document with `status: 'Pending'`.
- The Admin sees all pending requests in `PasswordResetRequests.jsx`, fetched via `GET /admin/password-reset-requests?status=Pending`.
- Admin can **Approve** (generates a new random password via `crypto.randomBytes(8).toString('hex')`, hashes it with `bcrypt`, saves it, marks the request `Approved`, and returns the plaintext password to the Admin UI) or **Reject** (with a comment, marks the request `Rejected`).
- The `POST /admin/organizers/:id/reset-password` endpoint checks for a `Pending` `PasswordResetRequest` for that organizer before proceeding; without an active request, it returns `403`.
- Resets only happen from the dedicated `PasswordResetRequests` page (there is no direct "Reset Password" button on `AdminDashboard`).
- History is preserved: all requests (`Pending` / `Approved` / `Rejected`) are stored with `handledBy`, `handledAt`, and `adminComment` for audit.

**Design Choices:**
- The `PasswordResetRequest` model decouples the workflow from the `User` model, enabling full history tracking without polluting the user record.
- The Admin never stores the plaintext password — it is generated, shown once in a modal, and never persisted.

---

### 5. Add to Calendar Integration

Calendar exports and deep links connect registration confirmations directly to participants' scheduling tools.

**Implementation:**
- **Backend helpers** (`backend/utils/helpers.js`): `generateICSContent(event, registration)` produces a valid RFC 5545 `.ics` file with `DTSTART`, `DTEND`, `SUMMARY`, `DESCRIPTION` (including Ticket ID and eligibility), and a unique `UID`. `googleCalendarUrl(event)` and `outlookCalendarUrl(event)` generate pre-filled deep links using the respective calendar APIs.
- **Registration emails** (both `participantController.js` for normal events and `organizerController.js` for merchandise approval): the `.ics` file is attached as `text/calendar`, and the HTML email body includes styled "📅 Google Calendar" and "📅 Outlook" buttons.
- **Frontend** (`frontend/src/utils/calendar.js`): `downloadICS(event, registration)` generates the same `.ics` in the browser and triggers a file download. `googleCalendarUrl(event)` and `outlookCalendarUrl(event)` are used on the Participant Dashboard for each upcoming registered event.
- **Discord Webhook**: the embed includes an "Add to Calendar" field with inline Markdown links for both Google and Outlook.

**Design Choices:**
- ICS is generated both server-side (for email attachment) and client-side (for on-demand download) using identical logic, keeping the calendar data consistent.
- Google Calendar uses the `render?action=TEMPLATE` endpoint; Outlook uses the `deeplink/compose?rru=addevent` endpoint — both work without OAuth.
- QR codes in emails are attached as CID-referenced inline images (base64 buffer with `Content-ID` header) rather than DataURL `src` attributes, because Gmail blocks DataURL image rendering in email bodies.

---

## Architecture & Design

### Role Isolation
Each JWT contains a `role` claim (`participant` | `organizer` | `admin`). Every protected route passes through `checkRole([...])` middleware. The frontend's `<ProtectedRoute>` additionally checks the role from `AuthContext` and redirects to `/login` on auth or role mismatch (and to `/participant/onboarding` if a participant has not completed onboarding). Role switching is architecturally impossible — a user's role is set at creation and never updated.

### No Role-Based Self-Registration for Organizers
Organizer accounts are provisioned exclusively by the Admin via `POST /admin/organizers`. The registration page only accepts participant sign-ups. IIIT email domain validation (`@iiit.ac.in`, `@students.iiit.ac.in`, `@research.iiit.ac.in`) is enforced at the backend and determines `participantType` (`IIIT` vs `Non-IIIT`) automatically — participants cannot declare themselves as IIIT students without a valid IIIT email.

### Event Status Lifecycle
Events follow the lifecycle: `Draft → Published → Ongoing → Completed`. A `syncEventStatuses()` function runs before every public event fetch and auto-transitions events based on `startDate` / `endDate` relative to `now`. This keeps statuses accurate without a cron job.

### Fuzzy Search Architecture
`GET /events` builds a structured MongoDB query for status, event type, eligibility, date range, and tags, then runs `Fuse.js` **server-side** (`backend/controllers/eventController.js`) across `title`, organizer name/email, `tags`, and `description`. This avoids requiring MongoDB Atlas Search while still providing typo-tolerant matching.

### Follower Count
Follower counts are computed at query time using `ParticipantProfile.countDocuments({ followedClubs: userId })` in the `getAllOrganizers` handler. This avoids storing a denormalized counter that could drift from the actual `followedClubs` arrays. On the frontend, the count is updated optimistically in local state when Follow/Unfollow is clicked, providing instant feedback without a refetch.

---

## Local Setup Instructions

### Prerequisites

- Node.js ≥ 18
- npm ≥ 9
- MongoDB Atlas account (or local MongoDB ≥ 6)

---

### 1. Clone the repository

```bash
git clone <repo-url>
cd felicity-management
```

---

### 2. Backend Setup

```bash
cd backend
npm install
```

Create a `.env` file in `backend/`:

```env
PORT=5000
MONGODB_URI=mongodb+srv://<user>:<password>@cluster.mongodb.net/felicity
# (MONGO_URI is also supported as a fallback)
JWT_SECRET=your_jwt_secret_here
# Optional (defaults to 7d)
JWT_EXPIRES_IN=7d

# Admin account (required by `npm run seed:admin`)
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=your_secure_admin_password
# Optional display name overrides for login response
ADMIN_FIRST_NAME=Admin
ADMIN_LAST_NAME=User

# Email (SMTP — e.g. Gmail App Password; falls back to console logging if omitted)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your@gmail.com
EMAIL_PASSWORD=your_app_password
# Optional sender override (defaults to EMAIL_USER)
EMAIL_FROM=your@gmail.com

# Frontend URL — used for CORS (Express + Socket.IO) and Discord webhook event links
# In production, set this to your deployed frontend URL, e.g. https://felicity.example.com
FRONTEND_URL=http://localhost:5173
```

Seed the admin account:

```bash
npm run seed:admin
```

This creates the admin user using `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `backend/.env` (the script exits with an error if either variable is missing).

Start the backend:

```bash
npm run dev      # development (nodemon)
# or
npm start        # production
```

The backend runs at **http://localhost:5000**.

---

### 3. Frontend Setup

```bash
cd frontend
npm install
```

Create a `.env` file in `frontend/`:

```env
VITE_API_URL=http://localhost:5000
```

If `VITE_API_URL` is not set, `src/api/axios.js` defaults to `http://localhost:5000`.

Start the frontend:

```bash
npm run dev
```

The frontend runs at **http://localhost:5173**.

---

### 4. Running Both Together

There is no root `package.json`; run backend and frontend in two separate terminals:

```bash
# Terminal 1
cd backend && npm run dev

# Terminal 2
cd frontend && npm run dev
```

---

### 5. Default Credentials (after seed)

| Role | Email | Password |
|------|-------|----------|
| Admin | `ADMIN_EMAIL` in `backend/.env` | `ADMIN_PASSWORD` in `backend/.env` |
| Organizer | Created by Admin via `/admin/create-organizer` | Shown once in Admin modal on creation |
| Participant | Register via `/register` | Chosen at sign-up |

---

### 6. Key Routes

| Path | Description |
|------|-------------|
| `/login` | Login for all roles |
| `/register` | Participant self-registration |
| `/participant` | Participant dashboard (My registrations) |
| `/participant/onboarding` | Two-step onboarding (topics & clubs) |
| `/participant/events` | Browse events |
| `/participant/events/:id` | Event detail, registration & discussion forum |
| `/participant/organizers` | Clubs and organizers listing |
| `/participant/organizers/:id` | Organizer detail & events |
| `/participant/profile` | Participant profile & password change |
| `/organizer` | Organizer event management dashboard |
| `/organizer/create` | Create new event |
| `/organizer/edit/:id` | Edit event |
| `/organizer/events/:id` | Event participants, QR attendance & discussion |
| `/organizer/profile` | Organizer profile & password reset requests |
| `/admin` | Admin overview & organizer accounts |
| `/admin/create-organizer` | Create new organizer account |
| `/admin/password-reset-requests` | Approve/reject organizer password resets |
