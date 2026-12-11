# WHERE AM I?

A full-stack geography guessing game. You get up to five real photos of a place somewhere on Earth, drop a pin on the world map, and score up to **5,000 points** depending on how close you are. A game has five rounds.

Built with Next.js 16 (App Router, Cache Components), TypeScript, Tailwind CSS 4, MongoDB + Mongoose, Zod, React Leaflet, Framer Motion, Recharts and Lucide.

---

## Features

**Game modes**

| Mode | Ranked | Notes |
| --- | --- | --- |
| Classic | ✓ | 5 random locations from the whole world |
| Daily Challenge | ✓ | Same 5 locations for everyone each UTC day; one attempt per player; separate daily leaderboard and countdown |
| Country | ✓ | Locations from one country (needs ≥ 3 active locations; plays min(5, available) rounds) |
| Continent | ✓ | Locations from one continent |
| Practice | ✗ | Unlimited rounds, end any time; never affects leaderboards |

**Scoring**

- Distance is the great-circle (Haversine) distance.
- Score is `round(5000 × e^(−distance_km / 2000))`, calculated **only on the server**.
- Coordinates are never sent before a guess. Photos go through an authenticated proxy, because Wikimedia file names often contain the place name.
- Every guess is an atomic, conditional update, so double-clicks, replays and parallel requests cannot score a round twice.
- A unique index enforces one daily attempt per player.

**Progression**

- XP is `floor(score / 50)` per round, plus 100 for each completed game.
- Levels follow a quadratic curve (level L needs `250 × L × (L − 1)` XP).
- There are 8 achievements, evaluated on the server after every game.

**Profiles and leaderboards**

- Profiles show statistics, a score-history chart, category accuracy, recent games and achievements. You can edit your avatar, bio and home country. Public profiles live at `/u/<username>`.
- Leaderboards cover today, this week, this month and all time, with pagination. They show your own rank and exclude practice games and suspended players.

**Admin dashboard** (`/admin`)

- Overview and analytics.
- Location create, edit, activate and delete. Locations already used in games are deactivated instead of deleted, to keep game history intact. A map picker sets coordinates.
- User search, per-user statistics, promote and demote, suspend and restore.
- Every admin action is checked on the server against the role stored in the database.

**Locations**

- 94 real places across 6 continents (Europe 27, Asia 20, North America 14, Africa 13, South America 12, Oceania 8), stored in [scripts/data/locations.json](scripts/data/locations.json).
- Every photo is a freely licensed Wikimedia Commons file.
- Each place has a main photo plus up to 4 extra photos of the same place. Players flip through them with the arrows, the thumbnail strip or the ← / → keys.
- Each photo stores its image URL, Commons source page, author attribution and license. All of them are credited after each round and on the results page.

---

## Quick start (local)

Requirements: Node.js 20.9 or newer (tested on 24) and npm.

```bash
npm install
cp .env.example .env.local     # then fill in the values (see below)
```

You need a MongoDB database. Use either:

- **Atlas** (see [MongoDB Atlas setup](#mongodb-atlas-setup)), or
- **a throwaway local server**, with nothing to install. Run this in a second terminal and leave it running:

  ```bash
  npm run db:dev    # MongoDB on 127.0.0.1:27017, data stored in ./.data/mongo
  ```

  Then set `MONGODB_URI=mongodb://127.0.0.1:27017/whereami`.

Seed the location dataset and create your admin account, then start the app:

```bash
npm run seed                   # locations + achievements + admin from ADMIN_* vars
npm run dev                    # http://localhost:3000
```

Optional, **development only**: `npm run seed -- --sample` adds three demo players with real played games, so the leaderboards and charts have content. It refuses to run when `NODE_ENV=production`. Remove the demo players with `npm run seed -- --clear-sample`.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / serve |
| `npm test` | Vitest suite (uses an in-memory MongoDB; no setup needed) |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript |
| `npm run seed` | Idempotent seed: inserts new locations, leaves existing ones alone |
| `npm run seed -- --update` | Also overwrites existing seeded locations with the dataset values |
| `npm run db:dev` | Local persistent MongoDB for development |
| `node scripts/build-gallery.mjs` | Fetches extra photos for places that have none yet (add `--force` to rebuild all) |

---

## Environment variables

All of them are documented in [.env.example](.env.example).

| Variable | Required | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | yes | MongoDB connection string, including the database name |
| `AUTH_SECRET` | yes | Session signing secret, at least 32 characters. Generate one: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | for seeding | The initial admin account (created by `npm run seed`) |
| `ADMIN_USERNAME` | no | Defaults to `admin` |
| `IMAGE_PROXY_HOSTS` | no | Hosts the image proxy may fetch from (default: Wikimedia and Unsplash) |
| `NEXT_PUBLIC_MAP_TILE_URL`, `NEXT_PUBLIC_MAP_ATTRIBUTION` | no | Use your own map tile provider (default: Esri Dark Gray Canvas with English labels) |

Secrets are only read on the server. Nothing except the two `NEXT_PUBLIC_MAP_*` values ever reaches the browser.

---

## MongoDB Atlas setup

1. Create a free cluster at <https://cloud.mongodb.com>.
2. **Database Access:** add a database user with a password and the "Read and write to any database" role. Better still, restrict it to the `whereami` database.
3. **Network Access:**
   - For local development, add your IP.
   - For Vercel, add `0.0.0.0/0`, because Vercel functions have no fixed IPs. Alternatively, use Atlas's Vercel integration or private networking.
4. **Connect → Drivers:** copy the connection string and add the database name to the path:
   `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/whereami?retryWrites=true&w=majority`
5. Put it in `MONGODB_URI`, then run `npm run seed` once from your machine against that URI.

The app creates its indexes automatically when it starts. These include the unique username and email indexes, one daily attempt per user, one guess per round, and the leaderboard indexes.

---

## Deploying to Vercel

1. Push the repository to GitHub and import it in Vercel. The framework is detected automatically, with no extra configuration.
2. In **Settings → Environment Variables**, add `MONGODB_URI` and `AUTH_SECRET` for Production, and for Preview if you use it, plus any optional variables.
3. Deploy.
4. Seed once from your machine with the production URI:
   ```bash
   MONGODB_URI="mongodb+srv://…/whereami" ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a-strong-passw0rd' npm run seed
   ```
   (On Windows PowerShell, set each variable with `$env:NAME="value"` first.) Never use `--sample` against production; the script refuses to when `NODE_ENV=production`.
5. Sign in with the admin account and open `/admin`.

Session cookies are `httpOnly`, `SameSite=Lax`, and `Secure` in production, so production must use HTTPS. Vercel provides it.

---

## Architecture

```
src/
  app/                 pages (thin server shells) + api/ route handlers
  components/          client UI, grouped by feature (game, map, admin, profile, …)
  lib/                 shared utilities: geo/scoring, xp, validation (Zod), db, auth, rate limit, API helpers
  models/              Mongoose schemas: User, Location, Game, Round, Achievement, UserAchievement, DailyChallenge
  server/              server-only domain logic: games, daily, leaderboard, stats, achievements, users, locations
  proxy.ts             redirects signed-out visitors away from protected pages (Next 16's replacement for middleware)
scripts/               seed.ts, dev-db.mjs, data/locations.json
tests/                 Vitest suites (auth, database, gameplay, scoring, duplicates, competitive, admin)
```

**Authentication**

- Passwords are hashed with bcrypt (12 rounds), and login runs in constant time whether or not the user exists.
- Sessions are signed JWTs (HS256, `jose`) in an httpOnly cookie that lasts 7 days.
- Every API request re-reads the user from the database, so suspensions, role changes and forced sign-outs (through a token version) take effect immediately.
- The proxy only performs a quick redirect. Authorization is always enforced in the route handlers.

**API contract**

- Success responses look like `{ success: true, data }`.
- Errors look like `{ success: false, error: { code, message, details? } }` with the matching HTTP status: 400 validation, 401, 403, 404, 409 conflict or duplicate, 410 expired, 429 rate-limited, 503 database unavailable.
- All input is validated with Zod.

**Main endpoints**

| Area | Endpoints |
| --- | --- |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` |
| Users | `GET/PATCH /api/users/profile`, `GET /api/users/:username` |
| Games | `POST/GET /api/games`, `GET /api/games/:id`, `GET /api/games/:id/round`, `GET /api/games/:id/image?round=n`, `POST /api/games/:id/guess`, `POST /api/games/:id/finish`, `GET /api/games/:id/results` |
| Public data | `GET/POST /api/daily-challenge`, `GET /api/leaderboard?period=daily\|weekly\|monthly\|all&page=`, `GET /api/locations`, `GET /api/stats`, `GET /api/achievements` |
| Admin | `GET/POST /api/admin/locations`, `PATCH/DELETE /api/admin/locations/:id`, `GET /api/admin/users`, `GET/PATCH /api/admin/users/:id`, `GET /api/admin/analytics` |

**Rate limits**

| Action | Limit |
| --- | --- |
| Registration | 5 per 15 minutes per IP |
| Login | 20 per 15 minutes per IP, and 8 per 15 minutes per account identifier |
| Game creation | 30 per minute per user |
| Guesses | 30 per minute per user |
| Profile edits | 20 per minute per user |

---

## Adding locations

**Extra photos.** [scripts/build-gallery.mjs](scripts/build-gallery.mjs) adds up to 4 extra photos to each place in the dataset. It picks:

1. Commons files whose structured data says they depict the place (through the place's Wikidata item);
2. then files in the place's own Commons category;
3. then, as a strict fallback, well-rated photos taken nearby that are named after the place.

It keeps only landscape JPEGs at least 1280 px wide, with a free license and a named author. Run `npm run seed` afterwards: it adds the extra photos to existing locations that have none, without touching anything else. Admins can also edit each place's extra photos in `/admin/locations`.

- Admins can add locations in `/admin/locations`. Every location needs a real, licensed image URL, a source page, an attribution and a license.
- To add them in bulk, append to [scripts/data/locations.json](scripts/data/locations.json) and run `npm run seed`. The script validates every entry before writing anything.
- Only use images you are allowed to use, such as freely licensed Wikimedia Commons files.
- If you use a host other than Wikimedia or Unsplash, add it to `IMAGE_PROXY_HOSTS`.

---

## Testing

```bash
npm test
```

There are 60 tests. They run against a real MongoDB through `mongodb-memory-server`, which downloads the MongoDB binary once on first run. They cover:

- registration and login validation, duplicate accounts and suspended accounts;
- the Haversine and scoring formulas, and coordinate validation;
- the full game lifecycle;
- coordinate secrecy before a guess;
- duplicate and concurrent guesses, and the one-attempt daily rule;
- leaderboard exclusions;
- admin permissions;
- edge cases such as invalid IDs, expired games and other users' games.

---

## Known limitations

- **Rate limiting is in memory, per server instance.** On Vercel each function instance keeps its own counters, so limits are approximate under heavy traffic. For strict global limits, swap `src/lib/rate-limit.ts` for a shared store such as Upstash Redis.
- **No email verification or password reset.** These need an email provider, which isn't configured. Admins can manage accounts in the dashboard.
- **Images are served through the app's image proxy.** This keeps the answer secret, but it means photo bandwidth goes through your deployment. Responses are cached privately by the browser for a day. They are not shared through a CDN, because each one belongs to a signed-in player's game.
- **Map tiles** come from Esri's Dark Gray Canvas by default, with English labels and no key needed. Esri's terms require a (free) ArcGIS account for production use. Alternatively, set `NEXT_PUBLIC_MAP_TILE_URL` to another provider such as MapTiler or Stadia.
- **Production database:** the app was developed and tested against a local MongoDB and an in-memory MongoDB, not against an Atlas cluster, because no Atlas credentials were available. Mongoose works the same against Atlas, but do one end-to-end check after you deploy.
- **The daily challenge uses UTC dates.** The next challenge unlocks at 00:00 UTC, and the countdown shows this.

---

## Credits

- **Photos:** Wikimedia Commons contributors. Each photo's author, license and source link are shown in-game after each round, and are stored with the location.
- **Map tiles:** © Esri. **Map data:** Esri, HERE, Garmin, © OpenStreetMap contributors.
- WHERE AM I? is an independent project. It is not affiliated with any other geography game.
