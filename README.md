# QueueWise — Smart Queue and Appointment Management System

QueueWise is organized into two standalone folders — **`frontend/`** and **`backend/`** — with optional root orchestration scripts.

## Project Structure

```
├── frontend/                  # React, TypeScript, Tailwind CSS, Three.js (3D Light UI)
│   ├── src/
│   │   ├── components/        # Three.js 3D scroll scene, Gemini chatbot, Navbar, Ticket modals
│   │   ├── context/           # Auth & real-time SSE QueueStream providers
│   │   ├── pages/             # 3D Landing, User Login, Admin Login, Customer & Admin Portals, Display, Tracker
│   │   └── lib/
│   └── package.json
├── backend/                   # Express, Mongoose (MongoDB), SSE, Gemini AI API
│   ├── config/                # Env & MongoDB connection manager
│   ├── models/                # User, Service, Counter, QueueTicket, Appointment, Notification
│   ├── routes/                # Auth, Services, Counters, Queue, Appointments, Admin, Chat, Health
│   ├── services/              # Queue engine, SSE broadcaster, Auto-seed, Gemini AI grounding
│   ├── middleware/            # JWT auth, DB health check, error handler
│   ├── tests/                 # Vitest + Supertest API & queue lifecycle tests
│   └── package.json
├── .env.example
└── package.json               # Root convenience scripts to run both folders together
```

---

## Key Features

- **3D Scrolling Light Landing Page**: Interactive Three.js WebGL scene (`QueueWise3DScene`) with light porcelain surfaces, dark high-contrast typography, scroll-choreographed 3D camera flight, orbital token flow splines, isometric counter monoliths, and pointer-tilt cards.
- **Dedicated Login Portals**:
  - **Normal User Login & Registration** (`/login`) -> Customer Portal (`/dashboard`)
  - **Dedicated Admin & Staff Login** (`/admin/login`) -> Operations Console (`/admin`)
- **Virtual Queue & Smart Scheduling**:
  - Sequential daily tokens (`GC-001`, `PE-002`, etc.) & priority tiers (`standard`, `appointment`, `priority`, `urgent`)
  - Dynamic Estimated Wait Time (EWT) & Server-Sent Events (`/api/queue/stream`) real-time updates
  - Slot capacity booking engine, reschedule, cancel, and self-service Check-In to Queue
- **Admin Operations Console**:
  - Live counter dispatch (`Call Next Ticket`, `Start Serving`, `Complete`, `Recall`, `No Show`)
  - Services & Counters configurator, hourly traffic analytics, and team management
- **Live Lobby Display Board** (`/display`) & **Public Tracker** (`/track`).
- **Gemini AI Chatbot**: Grounded in live MongoDB service wait times, open counters, and signed-in user bookings/tickets.

---

## Quick Start

### 1. Install Dependencies
```bash
npm run install:all
```
*(Or separately: `cd backend && npm install` and `cd frontend && npm install`.)*

### 2. Configure `.env`
Add your fresh MongoDB connection string and Gemini API key to `.env` (in the project root or `backend/.env`):
```env
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/queuewise?retryWrites=true&w=majority
GEMINI_API_KEY=your_gemini_api_key_here
```

### 3. Run Development Servers (Frontend + Backend)
From project root:
```bash
npm run dev
```
Or run them individually in two terminals:
```bash
cd backend && npm run dev
cd frontend && npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000`

When MongoDB connects for the first time on an empty database, QueueWise automatically seeds initial services, counters, sample tickets/appointments, and default evaluation accounts:
- **Admin Login (`/admin/login`)**: `admin@queuewise.app` / `Admin@QueueWise2026`
- **Customer Login (`/login`)**: `user@queuewise.app` / `User@QueueWise2026`

### 4. Production Build & Tests
```bash
npm run build
npm test
npm start
```
