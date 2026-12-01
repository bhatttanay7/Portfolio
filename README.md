# Portfolio CMS

The original multi-page HTML portfolio is now a React website backed by an Express API. The public pages and admin panel are in `frontend/`; the API is in `backend/`. Local development uses JSON files unless `DATABASE_URL` is set; Render uses PostgreSQL.

## Requirements

- Node.js 20 or newer
- npm

## Development

From the project root:

```powershell
npm install
npm install --prefix backend
npm install --prefix frontend
Copy-Item backend\.env.example backend\.env
```

Edit `backend\.env` and configure the SMTP credentials and `PUBLIC_URL` for your email provider/site before starting the application. Then run:

```powershell
npm run dev
```

Use an app password or SMTP credential from your email provider. Account verification, password reset, and activation messages are sent using the current site accent color.

Open the Vite URL printed in the terminal (normally `http://localhost:5173`). Visitors can register at `/register`, sign in at `/login`, and access full case studies and article bodies after activating their email. Accounts cannot sign in before activation. The admin account is the registered, activated email specified by `ADMIN_EMAIL` (preconfigured as `bhatttanay24@gmail.com` in the example). Open `/admin` after signing in with that account.

## Production

Build the React frontend, set `DATABASE_URL`, `ADMIN_EMAIL`, `PUBLIC_URL`, all `SMTP_*` settings, `MAIL_FROM`, and `NODE_ENV=production` in the server environment, then run `npm start` from the project root. The Express server serves `frontend/dist` and the API from the same origin. With `DATABASE_URL` set, site content, accounts, and reviews are stored in PostgreSQL tables. Without it, local development continues to use `backend/data/` JSON files. Use HTTPS in production; account cookies are marked Secure when `NODE_ENV=production`.

## Deploying with Netlify and Render

This project is configured to host the React frontend on Netlify and the Express API on Render. The browser sends API requests to `/api/...` on the Netlify site; Netlify proxies those requests to Render. This keeps the frontend and API same-origin in the browser, which allows the session cookie to work without configuring the browser for cross-site requests.

1. Push the repository to GitHub and sync the Render Blueprint from `render.yaml`. It defines the `portfolio-2` web service and a `portfolio-db` PostgreSQL database; the web service receives `DATABASE_URL` from the database's internal connection string. Render supplies `PORT`; do not set it manually. If your existing web service is not Blueprint-managed, create/attach a Render PostgreSQL database and set that service's `DATABASE_URL` to the database's **internal** connection string.
2. In Render's service environment, set `FRONTEND_ORIGIN` and `PUBLIC_URL` to the exact public Netlify site origin, for example `https://tanay-port-folio.netlify.app` (no trailing slash). Set `ADMIN_EMAIL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, and `MAIL_FROM` to your own values. `NODE_ENV=production` is declared in `render.yaml`.
3. The current Render service is available at `https://portfolio-2-7tng.onrender.com`; check its `/api/health` URL, which should return `{"ok":true}`. If Render assigns a different service URL, edit the `/api/*` target in `netlify.toml` to that exact URL and redeploy Netlify.
4. Import the same GitHub repository into Netlify. The checked-in `netlify.toml` sets the frontend base directory to `frontend`, builds with `npm run build`, and publishes `dist`. Confirm the Netlify site URL matches the `FRONTEND_ORIGIN` and `PUBLIC_URL` configured in Render.
5. After Netlify deploys, open `https://your-site.netlify.app/api/health`. It should also return `{"ok":true}` through the Netlify proxy. Then test the public site and sign-in/admin flows.

The backend's CORS allow-origin is configured from `FRONTEND_ORIGIN` (with the current Netlify URL as a fallback), credentials are enabled, and trailing slashes are normalized. The frontend calls relative `/api/...` URLs, so Netlify's rewrite proxies those requests to Render and keeps session cookies same-origin. `VITE_API_URL` is not read by the current frontend; remove that unused variable from Netlify rather than relying on it to route requests. A successful Render health check only confirms that the API process and database connection are up. A 404 on the Netlify `/api/...` path usually means the Netlify rewrite targets the wrong Render URL, or the requested API route does not exist.

### Importing the local MySQL database

The provided phpMyAdmin export can be imported without running its MySQL `DROP` or schema statements. The importer reads only the known portfolio tables, merges them with `backend/data/*.json`, prefers MySQL values for matching site content, appends local-only content, and merges users by ID/email (the existing local user record wins conflicts; liked IDs are combined). It refuses to overwrite a PostgreSQL database that already contains accounts or reviews.

1. Before users start registering on the deployed site, preview the import from the project root:

   ```powershell
   npm.cmd --prefix backend run db:import:mysql -- "C:\Users\bhatt\Downloads\tanay_portfolio.sql" --dry-run
   ```

   The dry run prints counts only and makes no database connection or writes.
2. For the actual import, temporarily put Render's **external** PostgreSQL connection string in the ignored local `backend/.env` as `DATABASE_URL=...`, and set `PGSSL=true`. Do not commit or share that URL. Run:

   ```powershell
   npm.cmd --prefix backend run db:import:mysql -- "C:\Users\bhatt\Downloads\tanay_portfolio.sql"
   ```
3. Remove the temporary external URL and `PGSSL` setting from `backend/.env`. The Render service uses its internal `DATABASE_URL` automatically. The importer is safe to rerun for the same dump; it stops rather than replacing non-default live data.

The Blueprint uses Render's free PostgreSQL plan for initial setup; check Render's current limits and use a paid plan for durable production data. The local JSON files remain a development fallback and should be backed up. In-memory login sessions are cleared whenever the backend restarts, so users may need to sign in again.

## Admin and content

The admin panel supports:

- Updating the profile, introduction, stats, skills, services, projects, testimonials, articles, and contact links.
- Searching and paginating public project/article listings, and paging through admin content with direct page jumps.
- Applying pending admin edits only after confirmation, with success and error alerts.
- Assigning administrator privileges to the verified account matching `ADMIN_EMAIL`.
- Registering and signing in, verifying email before account access, remembering the session, and resetting forgotten passwords.
- Requiring an activated account to read full case studies and article content; public pages expose only project/article summaries.
- Changing accent colors and the default light/dark/system appearance.
- Editing navigation links, showing or hiding the navbar, sidebar, footer, and homepage sections.
- Adding and removing repeatable content cards.
- Managing external website links and assigning them to project or article detail pages.

Without `DATABASE_URL`, portfolio content is persisted in `backend/data/site.json`; account records and password hashes are in `backend/data/users.json`. Keep local files and database backups private. The old starter portfolio is migrated to Tanay's full-stack profile on first load. Configure a real SMTP provider and strong environment secrets before exposing the service publicly. A test account can be created through the registration page, but cannot sign in until its activation email is delivered and confirmed.

## Routes

- `/` — portfolio home page
- `/projects` — filterable project collection
- `/case-study/:id` — project details
- `/blog` — articles
- `/blog/:id` — article
- `/register` — registration
- `/login` — sign in
- `/forgot-password` — request password reset
- `/activate?token=...` — activate a registered account
- `/reset-password?token=...` — set a new password
- `/admin` — settings panel for the activated administrator account

## Attribution

The starting static portfolio was based on the Folio HTML template by Laurent Begey and distributed by ThemeWagon. The source template is licensed under the MIT License.
