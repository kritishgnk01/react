# QueueWise — Smart Queue and Appointment Management System

QueueWise is a full-stack virtual queue, smart appointment scheduling, live lobby display, and AI concierge platform built with **React, TypeScript, Tailwind CSS, Three.js (3D Scroll-Choreographed Light UI), Express, MongoDB/Mongoose, Server-Sent Events (SSE), and Google Gemini**.

---

## Features

- **3D Scrolling Light Landing Page**: Interactive Three.js WebGL scene (`QueueWise3DScene`) with light porcelain surfaces, dark high-contrast typography, scroll-choreographed 3D camera flight, orbital token flow splines, isometric counter monoliths, and pointer-tilt cards.
- **Dedicated Authentication Portals**:
  - **Normal User Login & Registration** (`/login`) -> Customer Portal (`/dashboard`)
  - **Dedicated Admin & Staff Login** (`/admin/login`) -> Operations Console (`/admin`)
- **Virtual Queue Engine**:
  - Instant sequential daily tokens (`GC-001`, `PE-002`, etc.)
  - Priority tiers (`standard`, `appointment`, `priority`, `urgent`)
  - Real-time Estimated Wait Time (EWT) dynamically adjusted by active counters & rolling service duration
  - Live Server-Sent Events (`/api/queue/stream`) pushing real-time ticket calls and status transitions
- **Smart Appointment Booking**:
  - Real-time slot capacity engine preventing double bookings
  - Reschedule, cancel, and self-service **Check-In to Queue** converting an appointment into a prioritized queue token
- **Admin & Operations Console**:
  - Counter dispatch desk (`Call Next Ticket`, `Start Serving`, `Complete`, `Recall`, `No Show`)
  - Open / Pause / Close counters dynamically
  - Full Services & Counters configurator
  - Hourly traffic & department demand analytics + Team provisioning
- **Live Lobby Display Board** (`/display`) with optional Web Speech voice announcements & **Public Ticket Tracker** (`/track`).
- **Gemini AI Chatbot** (`Ask QueueWise AI`): Grounded in live MongoDB service wait times, open counters, and signed-in user tickets/appointments.

---

## Quick Start

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure `.env`
Edit the root `.env` file with your fresh MongoDB connection string and Gemini API key:
```env
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/queuewise?retryWrites=true&w=majority
GEMINI_API_KEY=your_gemini_api_key_here
```

### 3. Run Development Servers (API + Frontend)
```bash
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000`

When MongoDB connects for the first time on an empty database, QueueWise automatically seeds initial services, counters, sample tickets/appointments, and default evaluation accounts:
- **Admin Login (`/admin/login`)**: `admin@queuewise.app` / `Admin@QueueWise2026`
- **Customer Login (`/login`)**: `user@queuewise.app` / `User@QueueWise2026`

*(You can override those defaults in `.env` via `INITIAL_ADMIN_EMAIL`, `INITIAL_ADMIN_PASSWORD`, `DEMO_USER_EMAIL`, `DEMO_USER_PASSWORD`.)*

### 4. Production Build & Start
```bash
npm run build
npm start
```

### 5. Run Tests
```bash
npm test
```
