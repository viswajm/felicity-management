# Felicity Event Management System

A full-stack MERN application for managing Felicity fest events, participant registrations, merchandise sales, organizer accounts, and administrative workflows.

---

## Table of Contents

1. [Tech Stack Overview](#tech-stack-overview)
2. [Assumptions](#assumptions)
3. [Libraries & Justifications — Backend](#libraries--justifications--backend)
4. [Libraries & Justifications — Frontend](#libraries--justifications--frontend)
5. [Advanced Features Implemented](#advanced-features-implemented)
6. [Design Decisions](#design-decisions)
7. [Local Setup Instructions](#local-setup-instructions)

---

## Assumptions

- **Organizer login email = contact email**: When the Admin creates an organizer account, the login email address is assumed to be the same as the organizer's contact/public-facing email. There is no separate "login email" field; the single `email` field on the Organizer model serves both purposes. This simplifies account creation and keeps credentials unambiguous.
- **Multer disk storage for uploads**: Uploaded files (payment proofs, profile images, event images) are stored on the local filesystem via Multer's `diskStorage` adapter inside the `backend/uploads/` directory. No external object storage (Cloudinary, S3, etc.) is used.
- **IIIT email determines participant type**: A participant's `participantType` (`IIIT` or `External`) is inferred automatically from their registration email domain (`@iiit.ac.in`, `@students.iiit.ac.in`, `@research.iiit.ac.in`). Participants cannot manually declare their own type.
- **Admin account is pre-seeded**: The system assumes a single Admin account is created via `npm run seed:admin` before the application is used. There is no Admin self-registration flow.
- **Event status auto-transitions**: The system assumes server time is accurate. Event status (`Published → Ongoing → Completed`) is derived automatically from `startDate`/`endDate` comparisons at query time, without a background cron job.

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

## Libraries & Justifications — Backend

### Runtime & Framework

| Library | Version | Justification |
|---------|---------|---------------|
| `express` | ^5.2.1 | Industry-standard Node.js web framework. Minimal overhead, excellent middleware support, and straightforward REST API design make it the natural choice for the MERN stack. |
| `mongoose` | ^9.1.5 | MongoDB ODM that provides schema validation, relationship population (`.populate()`), and middleware hooks. Replaces raw `mongodb` driver with structured models, reducing data integrity bugs. |
| `dotenv` | ^17.2.3 | Loads environment variables from a `.env` file at runtime. Keeps secrets (JWT secret, DB URI, email credentials) out of source code, satisfying the deployment requirement of using env vars for Atlas credentials. |
| `cors` | ^2.8.6 | Enables Cross-Origin Resource Sharing so the Vite dev server (port 5173) can talk to the Express backend (port 5000) without browser blocking. Configured with `origin: "*"` for development; should be restricted in production. |
| `nodemon` | ^3.1.11 (dev) | Watches for file changes and restarts the server automatically during development. Eliminates manual restarts and accelerates the dev loop. |

### Authentication & Security

| Library | Version | Justification |
|---------|---------|---------------|
| `bcrypt` | ^5.1.1 | Implements adaptive password hashing with bcryptjs. The assignment mandates no plaintext password storage; bcrypt's salted hashing satisfies this and automatically handles salt generation and comparison. |
| `jsonwebtoken` | ^9.0.2 | Signs and verifies JWTs for stateless authentication. Used to protect all non-public routes. Short-lived tokens (configurable via env) and role-based claims (`role`, `sub`) power the three-role access control system without requiring server-side session storage. |

### File Handling & Storage

| Library | Version | Justification |
|---------|---------|---------------|
| `multer` | ^1.4.5-lts.1 | Multipart form-data middleware for Express. Handles file uploads for payment proofs, profile images, and event images. Configured with `diskStorage` to write files to `backend/uploads/` subdirectories, with file-type filters to reject non-image submissions. Files are served statically by Express via `app.use('/uploads', express.static('uploads'))`. |

### Communication

| Library | Version | Justification |
|---------|---------|---------------|
| `nodemailer` | ^8.0.1 | Sends transactional emails (registration confirmations, organizer credentials, password reset outcomes) via SMTP. Supports attachments, HTML bodies, and CID-based inline images — used to embed QR codes and attach `.ics` calendar files to confirmation emails. |
| `socket.io` | ^4.8.3 | Provides WebSocket-based bidirectional communication for the real-time discussion forum. Each event's forum is isolated in a named Socket.IO room (`event-forum-<eventId>`), eliminating polling and delivering instant message delivery. |

### Data & Search

| Library | Version | Justification |
|---------|---------|---------------|
| `qrcode` | ^1.5.4 | Generates QR code DataURLs (base64 PNG) stored directly on `Registration` documents. The payload includes `ticketId`, `eventId`, and `participantId` as a JSON string, enabling the QR scanner to validate attendance without an extra DB lookup. |
| `fuse.js` | ^7.1.0 | Client-side fuzzy search library used server-side to re-rank event results after a MongoDB regex pre-filter. This hybrid approach gives partial and approximate matching (e.g. typos in event names) without requiring MongoDB Atlas Search or a dedicated search index. |

---

## Libraries & Justifications — Frontend

### Core

| Library | Version | Justification |
|---------|---------|---------------|
| `react` + `react-dom` | ^19.2.0 | The assignment mandates a React-based frontend. React 19 introduces improved concurrent rendering and the `use` hook. Component-based architecture maps cleanly to the feature-rich UI (dashboards, modals, forms, tabs). |
| `react-router-dom` | ^7.13.0 | Declarative client-side routing with `<Route>`, `<Link>`, and `useNavigate`. Enables the multi-page SPA structure (dashboard, browse events, organizer detail, etc.) and role-based `<ProtectedRoute>` wrappers without full page reloads. |
| `axios` | ^1.13.5 | HTTP client with automatic JSON serialisation, response interceptors, and a configurable base URL. A single `api/axios.js` instance attaches the JWT `Authorization` header to every request via an interceptor, avoiding repetition across all API calls. |
| `vite` | ^7.2.4 (dev) | Next-generation build tool with near-instant HMR and ESM-native bundling. Significantly faster than Create React App for development iteration. Configured with `@vitejs/plugin-react` for Fast Refresh. |

### Realtime & Scanning

| Library | Version | Justification |
|---------|---------|---------------|
| `socket.io-client` | ^4.8.3 | Client counterpart to the backend Socket.IO server. Used in `DiscussionForum.jsx` to join event-specific rooms and receive/send messages in real time without polling. |
| `html5-qrcode` | ^2.3.8 | Browser-based QR code scanner using the device camera (via `getUserMedia`). Used in the organizer attendance flow to scan participant QR tickets, decode the JSON payload, and mark attendance — satisfying the Tier A QR Scanner requirement without a native app. |

### Linting & Types

| Library | Purpose |
|---------|---------|
| `eslint` + `eslint-plugin-react-hooks` + `eslint-plugin-react-refresh` | Enforces React best practices and catches hook rule violations during development. |
| `@types/react` + `@types/react-dom` | TypeScript type definitions for IDE intellisense even in a JSX-only project. |

---

## Advanced Features Implemented

### Tier A — Choose 2 (8 marks each)

#### ✅ 1. Merchandise Payment Approval Workflow

**Justification:** Merchandise sales require manual payment verification since Felicity does not have automated payment gateways. This workflow protects against false registrations by ensuring stock is only decremented and QR codes are only generated after an organizer explicitly approves a payment screenshot.

**Implementation:**
- Participant uploads a payment proof image (via `multer` to local disk storage) after registering for a Merchandise event. The registration enters `paymentApprovalStatus: 'Pending'`.
- The organizer sees a pending approvals list in `OrganizerEventDetail.jsx` and can Approve or Reject with an optional remark.
- On **Approve**: stock is atomically decremented using MongoDB `$inc` with a conditional filter (`stockQuantity: { $gte: requestedQty }`) to prevent overselling. A `ticketId` is generated, a QR code is created via `qrcode`, and a confirmation email with CID-embedded QR and an `.ics` calendar attachment is sent via `nodemailer`.
- On **Reject**: the participant is notified and can re-upload.
- Forms are locked after the first approved registration to prevent schema drift.

**Design Choices:**
- Atomic `$inc` with a stock floor guard prevents race conditions when multiple approvals happen simultaneously.
- QR is generated *only after approval*, not at purchase time, to satisfy the "QR generated only after approval" requirement.
- Stock is decremented at approval time, not reservation time, to avoid holding stock for unconfirmed orders.

---

#### ✅ 2. QR Scanner & Attendance Tracking

**Justification:** Manual roll-call at Felicity events is error-prone and slow. A QR-based system ties attendance directly to the registration record, providing timestamped, auditable entries and eliminating duplicate check-ins.

**Implementation:**
- Each approved registration has a QR code whose payload is `JSON.stringify({ ticketId, eventId, participantId })`.
- The organizer opens `AttendanceTab.jsx` which activates `html5-qrcode` to scan via the device camera.
- On scan, the decoded payload is sent to `PATCH /organizers/events/:eventId/attendance` which validates the ticket belongs to the event, checks for duplicates, timestamps the attendance (`attendedAt`), and sets `attended: true` on the `Registration` document.
- Duplicate scans return a clear error with the original timestamp.
- Manual override is available for organizers to mark/unmark attendance with a free-text audit reason stored in `Registration.attendanceOverrideReason`.
- The attendance tab shows counts and allows CSV export of the full participant + attendance list.

**Design Choices:**
- `html5-qrcode` works entirely in-browser without a backend scanning service, keeping the system self-contained.
- Attendance data is on the `Registration` model (not a separate collection) for simpler joins and consistent exports.

---

### Tier B — Choose 2 (6 marks each)

#### ✅ 1. Real-Time Discussion Forum

**Justification:** Participants frequently have last-minute questions about events. A per-event forum eliminates the need for WhatsApp groups and keeps discussions searchable and moderated within the platform.

**Implementation:**
- Each event has a `Message` collection keyed by `eventId`. Messages store `sender` (User ref), `content`, `createdAt`, and an `isDeleted` soft-delete flag for moderation.
- `DiscussionForum.jsx` connects to Socket.IO on mount, joins the room `event-forum-<eventId>`, and listens for `new-message` events.
- Sending a message POSTs to the REST API (persisting to MongoDB) and then the controller emits a `new-message` event to the Socket.IO room so all connected clients update instantly.
- Organizers and Admins can delete messages (soft delete) via a moderation button; a `message-deleted` socket event notifies connected clients to hide the message.
- The forum is shown on the Event Detail page for both participants and organizers.

**Design Choices:**
- Hybrid REST + Socket.IO: REST handles persistence and auth; Socket.IO handles delivery. This avoids losing messages if a client briefly disconnects.
- Soft deletes preserve audit trails for moderation records.
- Socket.IO rooms isolate traffic per event; a single server instance handles all events efficiently.

---

#### ✅ 2. Organizer Password Reset Workflow

**Justification:** Organizers cannot self-reset passwords (no self-service portal per the requirements). The Admin-approval system creates an auditable paper trail and prevents unauthorised password resets.

**Implementation:**
- Organizers submit a reset request (with an optional reason) via their Profile page → `POST /organizers/request-password-reset`. This creates a `PasswordResetRequest` document with `status: 'Pending'`.
- The Admin sees all pending requests in `PasswordResetRequests.jsx`, fetched via `GET /admin/password-reset-requests?status=Pending`.
- Admin can **Approve** (generates a new random password via `crypto.randomBytes`, hashes it with `bcrypt`, saves it, marks the request `Approved`, and returns the plaintext password to the Admin UI) or **Reject** (with a comment, marks the request `Rejected`).
- The arbitrary `POST /admin/organizers/:id/reset-password` endpoint is restricted: it checks for a `Pending` `PasswordResetRequest` for that organizer before proceeding. Without an active request, it returns 403.
- The "Reset Password" button is removed from the `AdminDashboard` organizer list — resets only happen from the dedicated `PasswordResetRequests` page.
- History is preserved: all requests (Pending / Approved / Rejected) are stored with `handledBy`, `handledAt`, and `adminComment` for audit.

**Design Choices:**
- The `PasswordResetRequest` model decouples the workflow from the `User` model, enabling full history tracking without polluting the user record.
- The Admin never sees or stores the plaintext password — it is generated, shown once, and never persisted.

---

### Tier C — Choose 1 (2 marks)

#### ✅ Add to Calendar Integration

**Justification:** Participants forget event dates. Calendar integration bridges the registration confirmation with the participant's daily scheduling tool, directly increasing attendance rates.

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

## Design Decisions

### Role Isolation
Each JWT contains a `role` claim (`participant` | `organizer` | `admin`). Every protected route passes through `checkRole([...])` middleware. The frontend's `<ProtectedRoute>` additionally checks the role from `AuthContext` and redirects to `/not-found` on mismatch. Role switching is architecturally impossible — a user's role is set at creation and never updated.

### No Role-Based Self-Registration for Organizers
Organizer accounts are provisioned exclusively by the Admin via `POST /admin/organizers`. The registration page only accepts participant sign-ups. IIIT email domain validation (`@iiit.ac.in`, `@students.iiit.ac.in`, `@research.iiit.ac.in`) is enforced at the backend and determines `participantType` automatically — participants cannot declare themselves as IIIT students without a valid IIIT email.

### Event Status Lifecycle
Events follow the lifecycle: `Draft → Published → Ongoing → Completed`. A `syncEventStatuses()` function runs before every public event fetch and auto-transitions events based on `startDate` / `endDate` relative to `now`. This keeps statuses accurate without a cron job.

### Fuzzy Search Architecture
A hybrid approach is used: MongoDB regex pre-filters the dataset in the DB (fast), then Fuse.js re-ranks results client-side by relevance score (smart). This avoids requiring MongoDB Atlas Search (a paid tier feature) while still providing typo-tolerant matching.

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
MONGO_URI=mongodb+srv://<user>:<password>@cluster.mongodb.net/felicity
JWT_SECRET=your_jwt_secret_here

# Email (SMTP — e.g. Gmail App Password)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your@gmail.com
EMAIL_PASSWORD=your_app_password

# Frontend URL — used for CORS (Express + Socket.IO) and Discord webhook event links
# In production, set this to your deployed frontend URL, e.g. https://felicity.example.com
FRONTEND_URL=http://localhost:5173
```

Seed the admin account:

```bash
npm run seed:admin
```

This creates the admin user with credentials defined in `scripts/seedAdmin.js` (edit the file to set the desired Admin email and password before running).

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

### 4. Running Both Together (from root)

```bash
# Root package.json concurrently script (if configured):
npm run dev
# or open two terminals:
cd backend && npm run dev
cd frontend && npm run dev
```

---

### 5. Default Credentials (after seed)

| Role | Email | Password |
|------|-------|----------|
| Admin | Set in `scripts/seedAdmin.js` | Set in `scripts/seedAdmin.js` |
| Organizer | Created by Admin via Dashboard | Shown in Admin Dashboard on creation |
| Participant | Register via `/register` | Chosen at sign-up |

---

### 6. Key Routes

| Path | Description |
|------|-------------|
| `/login` | Login for all roles |
| `/register` | Participant self-registration |
| `/participant/dashboard` | Participant dashboard |
| `/participant/events` | Browse events |
| `/organizer/dashboard` | Organizer event management |
| `/organizer/create` | Create new event |
| `/admin/dashboard` | Admin overview |
| `/admin/password-reset-requests` | Approve/reject password resets |
