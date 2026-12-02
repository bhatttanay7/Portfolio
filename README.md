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

Edit `backend\.env` and set `ADMIN_EMAIL` to the address that should have admin access. Then run:

```powershell
npm run dev
```

Open the Vite URL printed in the terminal (normally `http://localhost:5173`). Visitors can register at `/register` and sign in immediately at `/login` without email verification. The registered account matching `ADMIN_EMAIL` (preconfigured as `bhatttanay24@gmail.com` in the example) has admin access. Open `/admin` after signing in with that account.

## Production

Build the React frontend, set `DATABASE_URL`, `ADMIN_EMAIL`, and `NODE_ENV=production` in the server environment, then run `npm start` from the project root. The Express server serves `frontend/dist` and the API from the same origin. With `DATABASE_URL` set, site content, member accounts, administrator accounts, and reviews are stored in PostgreSQL tables. Without it, local development continues to use `backend/data/` JSON files. Use HTTPS in production; account cookies are marked Secure when `NODE_ENV=production`.

## Deploying with Netlify and Render

This project is configured to host the React frontend on Netlify and the Express API on Render. The browser sends API requests to `/api/...` on the Netlify site; Netlify proxies those requests to Render. This keeps the frontend and API same-origin in the browser, which allows the session cookie to work without configuring the browser for cross-site requests.

1. Push the repository to GitHub and sync the Render Blueprint from `render.yaml`. It defines the `portfolio-2` web service and a `portfolio-db` PostgreSQL database; the web service receives `DATABASE_URL` from the database's internal connection string. Render supplies `PORT`; do not set it manually. If your existing web service is not Blueprint-managed, create/attach a Render PostgreSQL database and set that service's `DATABASE_URL` to the database's **internal** connection string.
2. In Render's service environment, set `FRONTEND_ORIGIN` to `https://tanay-port-folio-7.netlify.app` (no trailing slash), and set `ADMIN_EMAIL` to `bhatttanay24@gmail.com`. `NODE_ENV=production` is declared in `render.yaml`.
3. The current Render service is available at `https://portfolio-2-7tng.onrender.com`; check its `/api/health` URL, which should return `{"ok":true,"storage":"postgresql"}`. If Render assigns a different service URL, edit the `/api/*` target in `netlify.toml` to that exact URL and redeploy Netlify.
4. Import the same GitHub repository into Netlify. The checked-in `netlify.toml` sets the frontend base directory to `frontend`, builds with `npm run build`, and publishes `dist`. Set the Netlify site's custom domain to `tanay-port-folio-7.netlify.app` and confirm it matches `FRONTEND_ORIGIN` in Render.
5. After Netlify deploys, open `https://tanay-port-folio-7.netlify.app/api/health`. It should return `{"ok":true,"storage":"postgresql"}` through the Netlify proxy. If `storage` is `local-json`, registrations are not going to PostgreSQL.

The backend's CORS allow-origin uses `FRONTEND_ORIGIN` (with the current Netlify URL as a fallback), credentials are enabled, and trailing slashes are normalized. The frontend calls relative `/api/...` URLs, so Netlify's rewrite proxies those requests to Render and keeps session cookies same-origin. `VITE_API_URL` is not read by the current frontend; remove that unused variable from Netlify rather than relying on it to route requests. A 404 on the Netlify `/api/...` path usually means the Netlify rewrite targets the wrong Render URL, or the requested API route does not exist.

### Connect Render PostgreSQL to pgAdmin 4 (Windows)

The screenshots show three separate issues to fix:

- The **General → Name** field is empty. This is only a label for pgAdmin; enter something like `Render portfolio`.
- The **Connection → Host name/address** must contain only an external hostname. The Render page labels the hostname in the screenshots as **internal**; that internal hostname works from Render services, not from pgAdmin on your computer. Use the database's **External Database URL** instead.
- **Parameters → SSL mode** is currently `prefer`. Select `require` for the external connection.

One screenshot had `USER:PASSWORD@HOST` in **Host name/address**; the latest screenshot has Render's internal hostname there instead. Both are incorrect for pgAdmin on your computer. After rotating the credential below, click that field, press **Ctrl+A**, and replace everything with only the hostname from Render's **External Database URL**. Render may omit the port in its URL. In `postgresql://USER:PASSWORD@EXTERNAL_HOST/DATABASE`, enter only `EXTERNAL_HOST` as the host and enter the default PostgreSQL port `5432` separately. Do not type the placeholder text or angle brackets.

Do not use the internal hostname shown in Render's **Hostname** field; that address is only for Render services. Do not put the username, password, `@`, `postgresql://`, or `:5432` in pgAdmin's **Host name/address** field.

**Security first:** the latest screenshots show the database password in clear text. Treat it as exposed and rotate it before continuing:

1. In Render, open `portfolio-db` → **Info** → **Credential Rotation** → **+ New default credential**. Create a new username/password and keep them private.
2. Update the backend service to use the new credentials. If it is Blueprint-managed, sync the Blueprint and redeploy `portfolio-2`. Otherwise, open the backend service's **Environment** settings, update `DATABASE_URL` to the new **internal** database URL, save, and redeploy.
3. After the app and pgAdmin work with the new credential, remove the old credential in Render's **Credential Rotation** section if available. See [Render's credential rotation guide](https://render.com/docs/postgresql-credentials).

Now create a separate pgAdmin connection:

1. Right-click **Servers** → **Register** → **Server**.
2. On **General**, enter a label, for example `Render portfolio`. This is required; it is not the database name.
3. On **Connection**, copy the details from Render's **external** connection URL/details, using the new credential:
   - **Host name/address:** only the external hostname. In `postgresql://USER:PASSWORD@HOST/DATABASE`, it is the part after `@` and before `/`. If the URL includes `:5432`, stop before the colon instead. Do not include the scheme, username, password, `@`, or port. Do not use the internal hostname shown in the Render **Hostname** field.
   - **Port:** `5432`.
   - **Maintenance database:** the exact database name from Render's **Database** field / final URL segment. The provided pgAdmin screenshot shows `portfolio_db_osu0`, while the checked-in `render.yaml` currently names its database `tanay_portfolio`. Confirm which database the Render service's `DATABASE_URL` actually targets, and connect pgAdmin to that same database.
   - **Username** and **Password:** enter them in their separate fields. Never paste the complete URL into **Host name/address**.
   - **Save password?** is optional; use it only on a trusted computer.
4. Open **Parameters**. In the existing **SSL mode** row, change `prefer` to `require`.
5. Click **Save**. Expand **Servers** → your new server → **Databases** → your database → **Schemas** → **public** → **Tables**. Right-click a table → **View/Edit Data** → **All Rows**.

If pgAdmin says `failed to resolve host 'dpg-...-a'`, the Host field still has Render's **internal** hostname (shown in the dashboard's **Hostname** field). Replace it with the external hostname from **External Database URL**: use the part after `@` and before `/`, or before `:5432` if the URL includes a port. If it still fails, confirm the database status is **Available**, the new username/password are being used, and your computer's public IP is allowed in Render's **Networking** settings. Do not share the connection URL or screenshots containing credentials.

If pgAdmin reports `SQLSTATE 42501: permission denied for table primarytable`, check the `db=` value in the Render log. In the supplied log, pgAdmin ran `SELECT * FROM public.primarytable` while connected to database `postgres`, not the app database `portfolio_db_osu0`. In pgAdmin, either set **Connection → Maintenance database** to `portfolio_db_osu0`, or expand **Databases**, right-click `portfolio_db_osu0`, and open **Query Tool** from there. `primarytable` is not used by this portfolio or its importer; inspect `public.portfolio_site`, `public.portfolio_users`, or `public.portfolio_reviews` instead. The site content is stored as JSON in `portfolio_site`. Do not run broad `GRANT` commands.

**Data-retention warning:** your Render dashboard screenshot says this free database is scheduled to expire on **December 31, 2026**. Upgrade to a paid plan or export/backup the data before the date shown in Render; otherwise Render may delete the database.

The backend creates the database schema when it starts with `DATABASE_URL`. Account tables contain personal information and password hashes, so do not share their contents or screenshots.

### If a newly registered account is missing from PostgreSQL

1. In pgAdmin, select `portfolio_db_osu0`, refresh **Schemas → public → Tables**, and inspect `portfolio_users` (not `primarytable`). Make sure Query Tool was opened on this database, not the default `postgres` database. First verify the active database and row counts:

   ```sql
   SELECT
     current_database() AS database_name,
     (SELECT COUNT(*) FROM public.portfolio_users) AS users,
     (SELECT COUNT(*) FROM public.portfolio_site) AS site_rows;
   ```

   The provided screenshot reports database `portfolio_db_osu0`, 0 users, and 1 site row. Compare `database_name` with the database name in the Render service's configured `DATABASE_URL`; the screenshot's database name differs from `render.yaml`'s `tanay_portfolio`. Check recent accounts without displaying password hashes:

   ```sql
   SELECT id, name, email, role, created_at
   FROM public.portfolio_users
   ORDER BY created_at DESC;
   ```

2. If you registered while running the app locally, check `backend/.env`. Without `DATABASE_URL`, the local backend saves accounts to `backend/data/users.json`, not PostgreSQL. That local file does not automatically sync with Render. To write local registrations to PostgreSQL, configure the local backend with the correct PostgreSQL `DATABASE_URL` and `PGSSL=true` for an external Render connection; never commit or share the connection string.
3. If you registered on the deployed website, open the Render web service's **Environment** settings and confirm `DATABASE_URL` points to the intended `portfolio-db` **internal** connection. The pgAdmin connection must point to the same database. If you rotated the database credential, sync the Blueprint (if managed by it) or update this environment variable and redeploy.
4. Check `/api/health`: `storage` is `postgresql` when the backend has a database connection and `local-json` when it does not. After fixing the environment, register a new test account on the deployed site and refresh `portfolio_users`.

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
- Assigning administrator privileges to the account matching `ADMIN_EMAIL`.
- Registering and signing in without email verification, and remembering the session.
- Requiring a signed-in account to read full case studies and article content; public pages expose only project/article summaries.
- Changing accent colors and the default light/dark/system appearance.
- Editing navigation links, showing or hiding the navbar, sidebar, footer, and homepage sections.
- Adding and removing repeatable content cards.
- Managing external website links and assigning them to project or article detail pages.

Without `DATABASE_URL`, portfolio content is persisted in `backend/data/site.json`; account records and password hashes are in `backend/data/users.json`. Keep local files and database backups private. The old starter portfolio is migrated to Tanay's full-stack profile on first load. Use strong environment secrets before exposing the service publicly. There is no email verification or password recovery flow; users who forget their password need administrator assistance.

Open `/admin` directly to reach the protected content editor. It manages portfolio content and appearance, not account passwords. Never commit passwords or database credentials to Git; recover an existing account through a secure server-side process.

### PostgreSQL administrator accounts

On backend startup, `portfolio_admins` is created and existing administrator accounts are moved from `portfolio_users` into it, preserving their IDs, password hashes, activation fields, and liked-item data. Accounts with the configured `ADMIN_EMAIL` are included even if their old role was `member`. The existing `portfolio_site` content and reviews are not modified by this migration.

To add an administrator or reset one whose password is unknown:

1. Run `npm.cmd --prefix backend run admin:hash` in an interactive terminal. Enter and confirm a new password when prompted; input is hidden. Copy the generated `scrypt$...` hash, not the password.
2. In pgAdmin's Query Tool for the same database used by Render, run the following, replacing the example name, email, and hash:

   ```sql
   INSERT INTO public.portfolio_admins (name, email, password_hash)
   VALUES ('New Admin', lower('admin@example.com'), 'scrypt$PASTE_GENERATED_HASH_HERE')
   ON CONFLICT (email) DO UPDATE
   SET name = EXCLUDED.name,
       password_hash = EXCLUDED.password_hash;
   ```

The table generates the ID and creation timestamp. Use a newly chosen password; do not reuse a password shown in a screenshot or chat. The application reads administrator sign-ins from this table, while regular public registration cannot create production administrator accounts.

## Routes

- `/` — portfolio home page
- `/projects` — filterable project collection
- `/case-study/:id` — project details
- `/blog` — articles
- `/blog/:id` — article
- `/register` — registration
- `/login` — sign in
- `/admin` — settings panel for the administrator account

## Attribution

The starting static portfolio was based on the Folio HTML template by Laurent Begey and distributed by ThemeWagon. The source template is licensed under the MIT License.
