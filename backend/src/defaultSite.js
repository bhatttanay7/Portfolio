export const defaultSite = {
  schemaVersion: 2,
  profile: {
    name: "Tanay",
    greeting: "Hi, I'm",
    role: "Full-Stack Developer",
    location: "Available remotely",
    email: "bhatttanay24@gmail.com",
    availability: "Available for work",
    intro: "I build full-stack web applications from thoughtful interfaces and reliable APIs to the databases and deployment behind them.",
    portrait: "/images/tanay-profile.png",
    aboutTitle: "Building across the stack",
    about: "I'm Tanay, a full-stack developer with 1 year of experience building web applications. I enjoy taking a feature from its first interface through API design, data modeling, implementation, and testing.",
    aboutExtra: "My focus is on clear, maintainable code, responsive interfaces, secure account flows, and reliable integrations. I'm continuing to grow across frontend and backend development with every project.",
    skills: ["React", "JavaScript", "Node.js", "Express", "REST APIs", "SQL", "HTML / CSS", "Git"],
    stats: [
      { value: "10+", label: "Projects done" },
      { value: "1 year", label: "Experience" }
    ]
  },
  theme: {
    accent: "#3658c8",
    accentHover: "#2845a8",
    defaultMode: "light"
  },
  layout: {
    showNavbar: true,
    showSidebar: true,
    sidebarPosition: "right",
    showFooter: true,
    sidebarTitle: "On this page",
    homepageProjectIds: ["bhram-mysql", "northstar-studio", "pokeworld"],
    homepagePostIds: ["building-collegeconnect", "building-movieworld", "building-taskflow"],
    sidebarLinks: [
      { label: "Services", href: "#services" },
      { label: "Work", href: "/projects" },
      { label: "Blog", href: "/blog" },
      { label: "About", href: "#about" },
      { label: "Contact", href: "#contact" }
    ],
    footerLinks: [
      { label: "Services", href: "#services" },
      { label: "Work", href: "/projects" },
      { label: "Blog", href: "/blog" },
      { label: "About", href: "#about" },
      { label: "Contact", href: "#contact" }
    ],
    sectionOrder: ["services", "work", "blog", "about", "contact", "reviews"],
    footerText: "All rights reserved.",
    footerNote: "Designed and built with care.",
    navbarCta: "Create account",
    navbarCtaHref: "/register",
    sections: {
      services: true,
      work: true,
      about: true,
      reviews: true,
      blog: true,
      contact: true
    }
  },
  navigation: [
    { label: "Services", href: "#services" },
    { label: "Work", href: "/projects" },
    { label: "Blog", href: "/blog" },
    { label: "About", href: "#about" },
    { label: "Contact", href: "#contact" },
    { label: "Sign in", href: "/login" }
  ],
  copy: {
    services: { eyebrow: "What I do", title: "Services" },
    work: { eyebrow: "Portfolio", title: "Selected work" },
    about: { eyebrow: "About me" },
    reviews: { eyebrow: "Social proof", title: "What clients say" },
    blog: { eyebrow: "Ideas & notes", title: "From the blog" },
    projectsPage: { eyebrow: "Portfolio", title: "Selected projects", description: "Interactive web applications spanning full-stack products, education, entertainment, productivity, and discovery." },
    blogPage: { eyebrow: "Writing", title: "Project notes", description: "Design and implementation notes from the projects in my portfolio." },
    projectOverview: "Project overview",
    projectTools: "Services & tools",
    articleBack: "Back to the blog"
  },
  services: [
    { id: "frontend", title: "Frontend development", description: "Responsive React interfaces with reusable components, clear state management, and accessible interactions." },
    { id: "backend", title: "Backend & APIs", description: "Node.js services and REST APIs with structured validation, authentication, and dependable error handling." },
    { id: "data", title: "Databases & delivery", description: "Thoughtful data models, SQL queries, integration tests, and practical deployment workflows." }
  ],
  projects: [
    { id: "collegeconnect", title: "CollegeConnect - SVIT Student Portal", category: "frontend", categoryLabel: "Frontend", tags: ["React 19", "React Router 7", "Vite 8", "Tailwind CSS 4", "Lucide React", "localStorage"], year: "November 2026", description: "A college website and demo portal with public institute information, separate student and admin dashboards, and sample academic records.", image: "/images/collegeconnect.png", featured: true, caseStudy: "## One place for college information and student services\nCollegeConnect presents Shree Vidya Institute of Technology through a public-facing site for the institute, departments, faculty, admissions, events, placements, and contact information. The homepage highlights the institute profile and sample academic statistics, including six departments and 240 student records, with department, notice, and upcoming-event previews.\n\n## Student and administrator experiences\nThe student portal groups profile, attendance, timetable, results, examinations, fees, learning materials, notices, events, store orders, library, and achievements into dedicated sections. A separate administrator portal includes dashboards and management views for students, faculty, departments, subjects, schedules, exams, fees, materials, events, reports, and settings. Route guards separate the student and administrator demo views.\n\n## Frontend implementation and demo scope\nThe interface uses React 19, React Router 7, Vite 8, Tailwind CSS 4, and Lucide React. Sample students, faculty, departments, events, and notices are held in frontend data modules; demo account and portal changes use browser localStorage. There is no backend database or server-side authentication, so the role checks and stored records are for demonstration and should not be treated as production security." },
    { id: "movieworld", title: "Movie World - Cinema Discovery Platform", category: "frontend", categoryLabel: "Frontend", tags: ["React 19", "React Router 7", "Vite 8", "Tailwind CSS 4", "Lucide React"], year: "November 2026", description: "A cinematic movie guide with a curated catalog, detailed film pages, live title and cast search, genre filters, ratings, and flexible sorting.", image: "/images/movieworld.png", featured: true, caseStudy: "## A catalog built for discovery\nMovie World turns a curated list of films into a browsable cinema guide. The home page features Interstellar, highlights popular picks, offers a search panel, and previews the wider collection. Visitors can open the full Movies page, search by title, genre, actor, or director, narrow the list by genre, and sort by featured selection, rating, release year, or title.\n\n## Rich details for each film\nEach movie has a dedicated detail route with its backdrop and poster, overview, release year, rating, duration, language, director, genres, and cast. Related-film suggestions use shared genres and ratings to help viewers continue browsing. About and Contact pages complete the small multi-page experience.\n\n## Frontend implementation and scope\nThe app is built with React 19 and React Router 7, styled using Tailwind CSS 4, bundled by Vite 8, and uses Lucide React for icons. Movie information is held in a local JavaScript dataset; poster and backdrop artwork is served from TMDB image URLs. The project does not call a live movie-data API or include accounts, watchlists, reviews, or a backend. Search, filters, sorting, page navigation, and detail views operate entirely in the browser." },
    { id: "taskflow", title: "TaskFlow - Daily Todo Planner", category: "frontend", categoryLabel: "Frontend", tags: ["React 19", "Vite 8", "JavaScript", "CSS", "localStorage"], year: "November 2026", description: "A focused daily planner for adding, completing, and clearing tasks, with progress statistics, a live clock, and a saved light/dark theme.", image: "/images/taskflow.png", featured: true, caseStudy: "## A simple daily task flow\nTaskFlow helps people keep a short list of today's priorities in one place. Add a task from the entry field, mark it complete from its task card, remove individual tasks, or clear the list when starting fresh. A completed-versus-total indicator and three summary cards make progress visible without adding a complicated project-management workflow.\n\n## Small details that support the routine\nA live digital clock displays the current time and date. The light/dark theme switch remembers its choice, and task entries remain available after a reload in the same browser. The empty state gives the page a clear starting point before a task has been added.\n\n## Implementation and scope\nThe interface is built with React 19 and JavaScript, styled with CSS, and bundled with Vite 8. React state updates the task list and completion totals; localStorage persists the task array and theme preference on the device. There is no account system or cloud synchronization, so tasks are local to the browser and are not shared across devices." },
    { id: "digifarm", title: "Digifarm - Digital Agency Website", category: "frontend", categoryLabel: "Frontend", tags: ["React 19", "React Router 7", "Vite 8", "Tailwind CSS 4"], year: "November 2026", description: "A multi-page digital agency website presenting services, selected work, team members, and contact information through a polished responsive landing page.", image: "/images/digifarm.png", featured: true, caseStudy: "## A complete agency presence\nDigifarm is a digital-agency website designed to introduce the studio and guide prospective clients from its positioning to its services and contact details. The landing page combines a hero, agency introduction, service offerings, project portfolio, statistics, industry highlights, and a team carousel. Dedicated routes extend the experience with about, contact, portfolio, policy, and service-detail pages.\n\n## Clear content hierarchy\nThe site moves from a concise first impression into evidence of the agency's work and capabilities. Reusable cards and page sections keep service and portfolio information consistent, while the carousel gives the team area a more interactive presentation. Responsive styling adapts the layout for smaller screens.\n\n## Frontend implementation\nBuilt with React 19 and React Router 7, bundled by Vite 8, and styled with Tailwind CSS 4. Routing separates the page types without duplicating the overall application shell. This project is a frontend website; it does not include a backend CMS, server-side lead management, or a connected content database." },
    { id: "bhram", title: "Bhram - Horror Discovery Platform", category: "frontend", categoryLabel: "Frontend", tags: ["React", "React Router", "Vite", "Tailwind CSS", "Web Audio API"], year: "November 2026", description: "A dark, atmospheric horror-discovery frontend for browsing curated movies, web series, stories, audio, podcasts, books, games, and music through searchable collections.", image: "/images/bhram-hero.png", featured: true, caseStudy: "## A themed discovery experience\nBhram brings horror recommendations into a single, atmospheric interface. Its home page points visitors toward movies, web series, stories, audio stories, podcasts, books, games, and songs, while dedicated routes give each collection its own introductory copy and curated entries.\n\n## Reusable browsing patterns\nA shared collection view keeps search and category filtering consistent across destinations. React Router handles page navigation, and the theme selector remembers one of eleven visual themes in browser storage. The music control creates ambient sound with the Web Audio API instead of relying on a bundled audio track.\n\n## Frontend project\nBhram's responsive React interface focuses on themed content discovery, searchable collections, and an immersive visual identity." },
    { id: "bhram-mysql", title: "Bhram - Full-Stack Horror Discovery Platform", category: "fullstack", categoryLabel: "Full Stack", tags: ["React", "React Router", "Node.js", "Express", "MySQL", "mysql2", "bcryptjs", "JWT", "Vite"], year: "November 2026", description: "A full-stack horror library and interactive-fiction app. Members can browse curated collections, save account preferences, and continue two story games with progress stored in MySQL.", image: "/images/bhram-fullstack.png", featured: true, caseStudy: "## A responsive horror library\nBhram brings curated horror movies, web series, stories, audio stories, podcasts, books, games, and folklore into one themed discovery app. The React interface uses React Router for dedicated pages, with saved appearance and navigation preferences.\n\n## MySQL-backed accounts and preferences\nAn Express API handles registration, sign-in, user preferences, and game progress. The backend uses MySQL via mysql2, with tables for users, JSON-based per-user preferences, and saved game state. Passwords are hashed using bcryptjs and authenticated requests use JSON Web Tokens.\n\n## Interactive fiction with persistent progress\nThe app includes Bhram Special (12 chapters) and Ten lives (10 folklore-inspired encounters). Signed-in players can save game progress, decision history, and preferences to their account and pick up where they left off.\n\n## Technology and setup\nThe project uses React, React Router, Vite, Express, MySQL/MariaDB, mysql2, bcryptjs, and JWT. MySQL replaces MongoDB in this learning project; the supplied README documents local WAMP setup and database import." },
    { id: "northstar-studio", title: "Northstar Studio - Creative Studio Website", category: "fullstack", categoryLabel: "Full Stack", tags: ["React", "Tailwind CSS", "React Router", "Node.js", "Express", "MySQL", "JWT"], year: "November 2026", description: "A responsive creative-studio website with five public pages and an account-based appearance editor for creating, managing, and activating custom color palettes.", image: "/images/northstar-studio.png", featured: true, caseStudy: "## A considered online home for a creative studio\nNorthstar Studio is a responsive website for an independent creative studio, with dedicated Home, Studio, Services, Work, and Contact pages. Its warm editorial typography, muted palette, and persistent sidebar navigation carry the studio identity throughout the site.\n\n## Personalized appearance, saved to an account\nSigned-in users can create, edit, activate, and delete their own color palettes from the Appearance menu. Each palette has five editable colors: primary, secondary, accent, background, and text. New accounts start with three editable palettes.\n\n## Full-stack implementation with MySQL\nThe frontend uses React, React Router, Tailwind CSS, and Vite. An Express API with JWT-protected routes manages authentication and user-owned themes, while MySQL/MariaDB stores application data. The project includes a database schema and migration for the additional palette color, plus instructions for local WAMP development and deployment." },
    { id: "pokeworld", title: "PokeWorld - Pokémon Companion", category: "frontend", categoryLabel: "Frontend", tags: ["React", "React Router", "Vite", "PokéAPI", "localStorage", "CSS"], year: "November 2026", description: "A trainer companion with a searchable 1,025-entry Pokédex, regional and type filters, and dedicated Gym, League, movie, and trainer-profile sections.", image: "/images/pokeworld.png", featured: true, caseStudy: "## Explore the Pokédex\nSearch Pokémon by name or Pokédex number, narrow results by region or type, and browse a paginated list. The app loads the 1,025-entry index from PokéAPI, then requests detailed stats, abilities, height, weight, types, and official artwork for the Pokémon currently being viewed.\n\n## More than a catalog\nSeparate sections cover Gym Leaders and badges, regional Leagues, and Pokémon movies. Trainers can register a local profile, mark entries as explored, save favorites across Pokémon and other collections, and review their progress in the Me area.\n\n## Client-side architecture\nReact and React Router organize the single-page experience. PokéAPI supplies Pokémon data while curated JavaScript datasets hold the Gym, League, and movie collections. Profile, favorites, and exploration progress are persisted in localStorage, so this is a browser-based companion rather than a server-synced account system." }
  ],
  websites: [],
  testimonials: [],
  posts: [
    {
      id: "building-collegeconnect",
      title: "Building CollegeConnect: a student and college portal demo",
      category: "Frontend",
      date: "Nov 18, 2026",
      readTime: "5 min read",
      image: "/images/collegeconnect.png",
      excerpt: "A tour of CollegeConnect's institute pages, student and admin dashboards, sample records, and React-based routing.",
      content: "CollegeConnect is a college website and portal prototype for Shree Vidya Institute of Technology. It combines public information about the institute with separate student and administrator areas, making it possible to explore the main journeys of a campus portal in one responsive interface.\n\n## A public front door for the institute\nVisitors can browse the home page and dedicated About, Departments, Faculty, Admissions, Events, Placements, and Contact sections. The homepage introduces the institute, displays sample counts including six departments and 240 student records, highlights departments, and surfaces notices and upcoming events. Shared header and footer components keep navigation consistent across these public pages.\n\n## Two role-specific portal spaces\nAfter entering the demo login flow, students see a dashboard and focused sections for their profile, attendance, timetable, results, examinations, fees, materials, notices, events, store orders, library, and achievements. Administrators have a separate dashboard and management sections for students, faculty, departments, subjects, attendance, timetables, results, examinations, fees, notices, materials, events, store, library, reports, and settings. React Router organizes these pages and route guards send users to the area matching their selected demo role.\n\n## Data, state, and technology\nThe project uses React 19, React Router 7, Vite 8, Tailwind CSS 4, and Lucide React. Sample institute, department, student, faculty, event, and notice data lives in frontend JavaScript modules. The demo session and editable portal records are stored in the browser using localStorage, so they persist locally but are not synchronized between devices.\n\n## Important prototype boundary\nThis is a frontend demonstration, not a production campus system. The application does not connect to a backend database, and its role checks and browser-stored session are not server-enforced authentication. A real deployment handling grades, attendance, fees, or personal student details would need a secure backend, verified identities, authorization on every protected API, and carefully controlled access to institutional data."
    },
    {
      id: "building-movieworld",
      title: "Building Movie World: a cinematic discovery experience",
      category: "Frontend",
      date: "Nov 18, 2026",
      readTime: "4 min read",
      image: "/images/movieworld.png",
      excerpt: "Inside a React movie guide with a curated catalog, multi-field search, genre filters, sorted browsing, and detailed film pages.",
      content: "Movie World is a movie-discovery frontend designed to make a catalog of films easier and more enjoyable to explore. It gives viewers several ways to move from a broad collection to a film that fits their interests: start from featured and popular selections, search the catalog, or browse by genre and rating.\n\n## Building an explorer around a local catalog\nThe movie list is stored as local JavaScript data, with each entry containing fields such as title, release year, genres, rating, director, language, duration, description, cast, and image URLs. A shared search helper matches movie titles, genres, actors, and directors. The Movies page combines that search with a genre selector and sorting options for featured movies, highest rating, newest or oldest year, and alphabetical title.\n\n## From a card to the full movie profile\nThe homepage introduces a featured title and popular picks, then provides search and collection previews. Selecting a film opens its own route with a cinematic backdrop, poster, synopsis, rating, release information, duration, director, language, cast, genres, and related titles. The About and Contact routes round out the site, and a not-found page handles unknown movie paths.\n\n## A consistent responsive interface\nThe interface uses reusable movie cards, grids, a search control, and a shared site layout. React Router keeps the home, catalog, movie-detail, about, and contact pages connected as a single-page experience. Tailwind CSS 4 provides the dark cinematic styling and responsive layouts, while Lucide React supplies interface icons.\n\n## Technology and honest scope\nMovie World uses React 19, React Router 7, Vite 8, Tailwind CSS 4, and Lucide React. The catalog data is bundled with the frontend; poster and backdrop images use TMDB image URLs. There is no TMDB API integration, server, login, personal watchlist, or persistent user data in this version. That keeps the demo straightforward while leaving clear room for a future API-backed catalog or user features."
    },
    {
      id: "building-taskflow",
      title: "Building TaskFlow: a local-first daily todo app",
      category: "Frontend",
      date: "Nov 18, 2026",
      readTime: "3 min read",
      image: "/images/taskflow.png",
      excerpt: "How a small React task planner uses local state, browser storage, clear progress summaries, and a live clock to support a daily routine.",
      content: "TaskFlow is a small daily planner built around a direct loop: write down a task, work through it, and see what is left. The interface keeps that workflow visible instead of asking the user to configure projects, boards, or a large set of productivity features.\n\n## The task lifecycle\nThe task form trims the entered text and adds a new item to the list. Each task can be marked complete or active again, and individual tasks can be removed. A Clear All action resets the list. The empty state invites the user to start with a first task, while the completion ratio and total, active, and completed counters make the current list easy to scan.\n\n## A personal dashboard\nA live clock displays the current time and date near the top of the page. A light/dark theme control changes the visual mode and remembers the selection. Together with the task summaries, these elements make the app feel like a small personal workspace rather than an unadorned checklist.\n\n## React state with browser persistence\nReact state is the source of truth while the page is open. An effect writes the task array and chosen theme to localStorage, then the app reads those values on a later visit. This keeps the project lightweight and requires no account or server, but it also means tasks belong to that browser: there is no cloud backup, cross-device sync, or collaboration. A future version could add sign-in and a server API if those capabilities were needed.\n\n## Technology choices\nThe app uses React 19 and JavaScript for components and state, CSS for the responsive interface and theme styles, and Vite 8 for development and production builds. Its component structure separates the header, clock, task form, task list, and individual task rows so each part has a clear responsibility."
    },
    {
      id: "building-digifarm",
      title: "Building Digifarm: a multi-page digital agency experience",
      category: "Frontend",
      date: "Nov 18, 2026",
      readTime: "4 min read",
      image: "/images/digifarm.png",
      excerpt: "A walkthrough of Digifarm's agency landing page, service and portfolio routes, reusable React sections, and responsive presentation.",
      content: "Digifarm is a frontend website for a digital agency. Its purpose is to explain what the studio offers, show examples of its work, introduce its team, and give prospective clients a clear path to get in touch. Instead of making every detail compete on one screen, the site builds a visual story from the agency introduction through its capabilities and portfolio.\n\n## From first impression to useful detail\nThe home page starts with a hero and agency introduction, then presents service cards, selected projects, statistics, industries, and a team carousel. That sequence helps visitors understand the studio before asking them to explore individual services or work. Separate about, contact, portfolio, policy, and service-detail routes provide room for information that would otherwise make the landing page feel crowded.\n\n## Reusable pages and interactions\nReact components provide the building blocks for repeated cards and content sections, while React Router maps URLs to the distinct page types. The portfolio and service pages can therefore share a consistent visual language without flattening their different content into a single generic template. The team carousel adds a focused interaction to an otherwise straightforward browse-and-contact experience.\n\n## Responsive implementation\nThe layouts and styling adapt the content hierarchy to smaller screens, where card grids and multi-column sections need to become easier to scan. Tailwind CSS 4 is used alongside the React interface, with Vite 8 handling the development and production build. The implementation uses React 19 and React Router 7.\n\n## What the project includes\nDigifarm is a polished agency-site frontend: landing content, service and portfolio presentation, team and industry sections, and supporting pages. It should not be mistaken for a full agency platform: the supplied project does not include a backend CMS, database-backed lead capture, or server-side content management. Those could be added separately if the site needed editable content or persistent client inquiries."
    },
    {
      "id": "building-bhram",
      "title": "Building Bhram: a horror discovery app with MySQL",
      "category": "Full Stack",
      "date": "Nov 18, 2026",
      "readTime": "3 min read",
      "image": "/images/bhram-fullstack.png",
      "excerpt": "How Bhram combines a React horror library with an Express API and MySQL-backed accounts, preferences, and game progress.",
      "content": "Bhram is a horror discovery app for finding films, series, stories, audio, books, folklore, and games. A dark visual identity, searchable collections, and interactive fiction make it more than a static catalog; the full-stack version adds accounts and saved progress.\n\n## A React interface for eerie discoveries\nReact and React Router power the responsive frontend, with dedicated collection pages, theme and navigation preferences, and two original choice-based games. The shared collection views keep search and browsing consistent across movies, stories, podcasts, books, and other categories.\n\n## Express, authentication, and MySQL\nA Node.js and Express API handles registration, sign-in, user preferences, and game progress. MySQL is used instead of MongoDB, with mysql2 connecting the API to tables for users, JSON preferences, and saved game state. Passwords are hashed with bcryptjs and authenticated requests use JWTs.\n\n## Learning full-stack development\nBhram includes two chapter-based games, Bhram Special and Ten lives, with saved choices and progress. The project is configured for local development with WAMP and MySQL/MariaDB, and its README documents the schema and setup."
    },
    {
      "id": "building-pokeworld",
      "title": "Building PokeWorld: a Pok?dex with trainer progress",
      "category": "Frontend",
      "date": "Nov 18, 2026",
      "readTime": "2 min read",
      "image": "/images/pokeworld.png",
      "excerpt": "Combining live Pok?API data, regional and type filters, and browser-saved favorites in a React trainer companion.",
      "content": "PokeWorld turns a Pok?dex into a wider trainer companion. Alongside Pok?mon browsing, the app brings Gym Leaders, Leagues, movies, and a personal progress area together behind a small set of routes.\n\n## Load details when the trainer needs them\nThe app requests the 1,025-name Pok?mon index from Pok?API, then loads stats, abilities, types, measurements, and artwork for the visible results. Showing twelve entries per page makes the browsing surface manageable, and the search and region filters help trainers narrow the catalog. Type filtering uses the details fetched for the entries, while the region mapping covers nine regions.\n\n## Make progress personal\nTrainer profiles track explored Pok?mon, Gyms, movies, and Leagues, with favorites for each collection. The app saves this state in localStorage and updates it as trainers explore, so progress survives a page reload in the same browser without a backend account service.\n\n## Separate live data from curated collections\nPok?API is the source for Pok?mon details; Gym, League, and movie information is organized in local JavaScript datasets. React components and React Router keep those areas separate while reusing cards, search, filters, and pagination. A future server-backed version could sync profiles across devices, but the current implementation is a self-contained client-side experience."
    }
  ],
  contact: {
    title: "Let's build something",
    description: "Have an application idea or a technical challenge? I'd be glad to hear about it.",
    socialLinks: [
      { label: "Email", href: "mailto:bhatttanay24@gmail.com" },
      { label: "GitHub", href: "https://github.com/" }
    ]
  }
};
