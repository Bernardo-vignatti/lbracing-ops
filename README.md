<div align="center">

# LBracing Ops

**Real-time dispatch panel for a racing community.**<br>
Race control raises a Safety Car or Medical Car call, and everyone on duty sees it on their phone without reloading.

[![License: MIT](https://img.shields.io/badge/license-MIT-ff2d55)](LICENSE)
![Next.js](https://img.shields.io/badge/Next.js-15-0b0e14?logo=nextdotjs)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Realtime-3ecf8e?logo=supabase&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-installable-14191d)

[Leia em português](README.pt-BR.md) · [Operations manual (pt-BR)](docs/MANUAL.md) · [Changelog](CHANGELOG.md)

<img src="docs/images/board.png" alt="Dispatch board with two active calls, quick deploy buttons and the units panel" width="100%">

<sub>Screenshots use demo data.</sub>

</div>

## Why it exists

LBracing runs races on an Emergency Response: Liberty County (Roblox) server. During a race, staff have to know who is going where, right now. The panel replaces scattered messages with one board that every phone shares.

## Features

| | |
|---|---|
| 🚨 **Quick Deploy** | Five one-tap buttons: pick the location, optionally pick the units, confirm. |
| 📋 **Live call cards** | Each call moves through `Open → Units En Route → On Scene → Closed`, with units, notes and a map crop. |
| 🗺️ **Track map** | Staff draw circuits and drop named pins. Dispatch picks locations straight from the active track. |
| 🔔 **Dispatch alert** | The assigned unit's phone beeps and vibrates until they tap **Acknowledge**. |
| 🏁 **Race status** | A banner on every screen, controlled by admins only. |
| 📡 **Presence** | Someone who loses signal or closes the tab goes off duty automatically after a grace period. |
| 🔐 **Roles** | Admin, Staff, TSS and RRT, enforced by row level security in the database, not by hidden buttons. |

<table>
<tr>
<td width="68%"><img src="docs/images/map.png" alt="Track map editor with a circuit and six named pins"></td>
<td width="32%"><img src="docs/images/mobile.png" alt="Dispatch board on a phone"></td>
</tr>
</table>

## How it works

```mermaid
flowchart LR
  A[Race control<br>Quick Deploy] --> B[(Supabase<br>Postgres + RLS)]
  B --> C[Triggers<br>assign and release units]
  C --> B
  B --> D[One Realtime channel]
  D --> E[Every phone<br>board, map, log]
  E -. presence + heartbeat .-> B
```

- **One Realtime channel.** `OpsProvider` loads the data once and every screen reads the same state. Changes are optimistic and Realtime reconciles them.
- **The rules live in the database.** Assigning a unit, releasing it when a call closes and promoting the first admin are triggers in [`supabase/schema.sql`](supabase/schema.sql), so all clients agree.
- **Presence needs confirmation.** A dropped WebSocket starts a 15 s grace period, and the database refuses to take someone off duty while their heartbeat is still arriving.

## Running it

Requires Node.js and a free [Supabase](https://supabase.com) project.

```bash
npm install
cp .env.example .env.local   # fill in your project URL and publishable key
npm run dev                  # http://localhost:3000
```

Before the first run, execute [`supabase/schema.sql`](supabase/schema.sql) in the Supabase SQL Editor. **The first account to sign up becomes admin**, so create yours before sharing the link. The [manual](docs/MANUAL.md) covers setup, deployment, SQL recipes and troubleshooting.

<details>
<summary><b>Project structure</b></summary>

```
app/                 routes: board, roster, map, log, admin, login
components/
├─ OpsProvider.tsx   state, realtime, presence and mutations
├─ CallCard.tsx      call card with units and map crop
├─ map/              SVG map: canvas, thumbnail and editor
└─ ui/               shared primitives
lib/                 permissions, map geometry, dispatch sound, Supabase clients
supabase/schema.sql  tables, RLS policies, triggers and functions
```
</details>

## Known limitations

- There is no automated test suite yet. Type checking and the production build are the current checks.
- iOS does not let websites vibrate, so iPhones only get the sound and the banner.
- Browsers block sound until the first tap on the page.
- Free Supabase projects pause after about a week without access.

## License

[MIT](LICENSE).
