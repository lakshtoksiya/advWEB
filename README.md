# ⚖️ Advocate Legal Portfolio & Chambers Platform

A modern, Bar Council–compliant legal portfolio and client enquiry platform. It features a scroll-driven blazer opening, standalone section routes, **WhatsApp & Email consultation redirection**, a **persistent Enquiry Inbox**, and a dual-mode **Admin Portal** (Local Node.js or Supabase Cloud).

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES6%2B-F7DF1E?style=flat&logo=javascript&logoColor=black)
![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?style=flat&logo=nodedotjs&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Storage-3ECF8E?style=flat&logo=supabase&logoColor=white)
![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?style=flat&logo=vercel&logoColor=white)
![WhatsApp](https://img.shields.io/badge/Enquiry-WhatsApp%20API-25D366?style=flat&logo=whatsapp&logoColor=white)

---

## Repo Structure

```text
advWeb/
├── index.html          # Main portfolio layout & route detection script
├── styles.css          # Theme, animations & responsive styles
├── app.js              # Data hydration, animations, routing & form handlers
├── data.js             # Static fallback content
├── content.json        # Live JSON content store (local mode)
├── admin.html / .css / .js  # Admin Portal & Enquiry Inbox
├── server.mjs          # Zero-dependency Node.js backend & REST API
├── supabase-config.js  # Optional Supabase public keys
├── supabase-schema.sql # Tables, storage bucket & RLS policies
├── vercel.json         # Clean URL rewrites for deployment
└── assets/             # Portraits, certificates, galleries & layered visuals
```

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | HTML5, CSS3, Vanilla JavaScript (ES6+), Google Fonts |
| **Local Backend** | Node.js (`http`, `fs`, `path`, `crypto`) — zero npm dependencies |
| **Cloud Backend (Optional)** | Supabase (PostgreSQL, Auth, Storage, Row-Level Security) |
| **Messaging** | WhatsApp Click-to-Chat (`wa.me`) & `mailto:` |
| **Hosting** | Vercel (static hosting + clean route rewrites) |

---

## How It Works

- **Scroll-to-Open Intro:** Wheel/touch scroll drives the 3D blazer opening animation on first visit to `/` (skipped on sub-routes via `sessionStorage`).
- **Standalone Section Routes:** Every navbar link opens its route (`/about`, `/chronicle`, `/lok-adalat`, `/marriages`, `/licenses-degrees`, `/practice-areas`, `/chambers`) in a new tab showing only that section.
- **3-Tier Content Loading:** Loads live data from **Supabase Cloud** → falls back to **`/api/content`** (`server.mjs`) → falls back to **`data.js`** offline.
- **Interactive UI:** 4-layer GPU-animated brass Scales of Justice, scroll-filled golden experience timeline, pause-on-hover gallery marquees, and full-size document lightbox.

---

## Routes & APIs

- **Clean Frontend Routes:** `/`, `/about`, `/chronicle`, `/lok-adalat`, `/marriages`, `/licenses-degrees`, `/practice-areas`, `/chambers`, `/admin` (mapped via `server.mjs` locally and `vercel.json` on Vercel).
- **Public Read APIs:** `GET /api/content`, `/api/profile`, `/api/about`, `/api/chronicle`, `/api/lok-adalat`, `/api/marriages`, `/api/licenses`, `/api/practice-areas`, `/api/practice-areas/:id`, `/api/contact`.
- **Public Enquiry API:** `POST /api/enquiries`.
- **Protected Admin APIs:** `POST /api/content`, `POST /api/upload`, `GET / PATCH / DELETE /api/enquiries`, `POST /api/change-passcode`.

---

## Authentication & Authorization

- **Local Mode (`server.mjs`):**
  - Passcodes are hashed with salted `crypto.scryptSync` and checked with `crypto.timingSafeEqual`.
  - Login issues a random Bearer token stored in memory and required on all write/admin routes.
  - Private files (`admin-config.json`, `enquiries.json`) return `403 Forbidden` and are ignored by Git.
- **Cloud Mode (Supabase):**
  - Uses Supabase email/password Auth (with public sign-ups turned off).
  - Row-Level Security (RLS) allows public read of portfolio content and public enquiry insert only — editing content, uploading images, and managing enquiries require an authenticated admin session.

---

## WhatsApp & Email Redirection

1. Visitor fills out the consultation form or floating WhatsApp popup.
2. `app.js` silently sends a `POST` request with `keepalive: true` to save the enquiry in the **Admin Inbox** (Supabase or `enquiries.json`) so no message is lost.
3. It then URL-encodes the message and opens either **`https://wa.me/<number>?text=...`** (WhatsApp) or **`mailto:<email>?subject=...&body=...`** (Email client).

---

## Admin Portal Flow (`/admin`)

```mermaid
flowchart LR
    A["Open /admin"] --> B{"Supabase configured?"}
    B -- Yes --> C["Cloud Auth (Supabase)"]
    B -- No --> D["Local Passcode Auth"]
    C --> E["Dashboard: Enquiry Inbox, Content Editor & Image Upload"]
    D --> E
    E --> F["Saves to Supabase DB/Storage or Local content.json & assets/"]
    F --> G["Updates Live Website Immediately"]
```

---

