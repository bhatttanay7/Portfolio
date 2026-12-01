# Portfolio CMS

The original multi-page HTML portfolio is now a React website backed by an Express API. The public pages and admin panel are in `frontend/`; the API and file-backed content store are in `backend/`.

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

Build the React frontend, set `ADMIN_EMAIL`, `PUBLIC_URL`, all `SMTP_*` settings, `MAIL_FROM`, and `NODE_ENV=production` in the server environment, then run `npm start` from the project root. The Express server serves `frontend/dist` and the API from the same origin. Use HTTPS in production; account cookies are marked Secure when `NODE_ENV=production`.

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

Portfolio content is persisted in `backend/data/site.json`; account records and password hashes are in `backend/data/users.json`. Keep both files backed up and private. The old starter portfolio is migrated to Tanay's full-stack profile on first load. Configure a real SMTP provider and strong environment secrets before exposing the service publicly. A test account can be created through the registration page, but cannot sign in until its activation email is delivered and confirmed.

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
