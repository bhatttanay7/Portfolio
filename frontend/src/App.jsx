import { createContext, Fragment, useContext, useEffect, useMemo, useState } from "react";
import { Link, Route, Routes, useLocation, useNavigate, useParams } from "react-router-dom";
import AuthPage from "./Auth.jsx";
import Admin from "./Admin.jsx";
import Pagination from "./Pagination.jsx";

const api = async (path, options = {}) => {
  const response = await fetch(path, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers },
    credentials: "same-origin"
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.error || "Request failed.");
    error.status = response.status;
    error.code = result.code;
    throw error;
  }
  return result;
};

const AuthContext = createContext(null);

function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within the portfolio shell.");
  return context;
}

function SiteLink({ href, ...props }) {
  const { pathname } = useLocation();
  const to = href.startsWith("#") && pathname !== "/" ? `/${href}` : href;
  if (/^(https?:\/\/|mailto:|tel:)/i.test(to)) return <a href={to} {...props} />;
  return <Link to={to} {...props} />;
}

function useSite() {
  const [site, setSite] = useState(null);
  const [error, setError] = useState("");

  const refresh = async () => {
    try {
      setSite(await api("/api/site"));
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  useEffect(() => { refresh(); }, []);
  return { site, setSite, refresh, error };
}

function useTheme(site) {
  const [mode, setMode] = useState(() => localStorage.getItem("portfolio-theme") || "");
  const themeMode = mode || site?.theme.defaultMode || "light";
  const dark = themeMode === "dark" || (themeMode === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  const toggle = () => {
    const next = dark ? "light" : "dark";
    localStorage.setItem("portfolio-theme", next);
    setMode(next);
  };

  useEffect(() => {
    if (mode && mode !== site?.theme.defaultMode) return;
    localStorage.removeItem("portfolio-theme");
    setMode("");
  }, [site?.theme.defaultMode]);

  return { dark, toggle };
}

function SiteShell({ site, dark, toggle, children }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [sidebarExpanded, setSidebarExpanded] = useState(() => {
    const saved = localStorage.getItem("portfolio-sidebar");
    return saved === null || saved === "visible";
  });
  const [user, setUser] = useState(null);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [profile, setProfile] = useState(null);
  const [likes, setLikes] = useState({ projects: [], articles: [] });
  const [accountLoading, setAccountLoading] = useState(false);
  const [accountError, setAccountError] = useState("");
  const location = useLocation();
  const home = location.pathname === "/";
  const sidebarEnabled = Boolean(site.layout.showSidebar);
  const sidebarVisible = sidebarEnabled && sidebarExpanded;
  const links = site.navigation || [];
  const sidebarLinks = site.layout.sidebarLinks || [];
  const visibleLinks = links.filter((link) => {
    const signInLink = link.href === "/login" || link.label.toLowerCase() === "sign in";
    return !signInLink || (sessionChecked && !user);
  }).filter((link) => link.href !== "/" && link.href !== "/me" && !["home", "me"].includes(link.label.trim().toLowerCase()));
  const navigationLinks = [{ label: "Home", href: "/" }, ...visibleLinks, ...(user ? [{ label: "Me", href: "/me" }] : [])];
  const getHref = (href) => {
    if (href.startsWith("#") && !home) return `/${href}`;
    return href;
  };

  useEffect(() => {
    let active = true;
    api("/api/auth/session").then((result) => {
      if (active) {
        setUser(result.user);
        setSessionChecked(true);
        setAccountLoading(Boolean(result.user));
      }
    }).catch((error) => {
      if (!active) return;
      if (error.status !== 401) console.error("Could not check the account session:", error);
      setSessionChecked(true);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      setLikes({ projects: [], articles: [] });
      setAccountLoading(false);
      setAccountError("");
      return undefined;
    }

    let active = true;
    setAccountLoading(true);
    setAccountError("");
    api("/api/me").then((result) => {
      if (!active) return;
      setProfile(result.user);
      setLikes({ projects: result.likedProjectIds, articles: result.likedArticleIds });
    }).catch((error) => {
      if (active) setAccountError(error.message);
    }).finally(() => {
      if (active) setAccountLoading(false);
    });
    return () => { active = false; };
  }, [user]);

  const logout = async () => {
    try {
      await api("/api/auth/logout", { method: "POST" });
      setUser(null);
    } catch (error) {
      console.error("Could not sign out:", error);
    }
  };

  const toggleSidebar = () => {
    setSidebarExpanded((visible) => {
      const next = !visible;
      localStorage.setItem("portfolio-sidebar", next ? "visible" : "hidden");
      return next;
    });
  };

  const toggleLike = async (kind, id, liked) => {
    const result = await api("/api/me/likes", {
      method: "PUT",
      body: JSON.stringify({ kind, id, liked })
    });
    setLikes({ projects: result.likedProjectIds, articles: result.likedArticleIds });
    return result.liked;
  };

  return (
    <AuthContext.Provider value={{ user, sessionChecked, profile, likes, accountLoading, accountError, toggleLike }}>
    <div className={`site${sidebarEnabled ? ` site-with-sidebar sidebar-layout-${site.layout.sidebarPosition}${sidebarVisible ? "" : " sidebar-collapsed"}` : ""}`} style={{ "--accent": site.theme.accent, "--accent-hover": site.theme.accentHover }}>
      {site.layout.showNavbar && (
        <header className="topbar">
          <nav className="nav-wrap" aria-label="Main navigation">
            <div className="nav-links">
              {navigationLinks.map((link, index) => <SiteLink key={`${link.label}-${index}`} href={getHref(link.href)}>{link.label}</SiteLink>)}
            </div>
            <div className="nav-actions">
              <button className="icon-button" onClick={toggle} aria-label={`Switch to ${dark ? "light" : "dark"} theme`}>{dark ? "☼" : "◐"}</button>
              {user ? <div className="account-actions"><span className="account-name">Hi, {user.name}</span>{user.role === "admin" && <Link className="account-link" to="/admin">Admin</Link>}<button className="account-link" onClick={logout}>Sign out</button></div>
                : <SiteLink className="button button-small hide-mobile" href={getHref(site.layout.navbarCtaHref || "#contact")}>{site.layout.navbarCta}</SiteLink>}
              <button className="icon-button mobile-menu-button" onClick={() => setMenuOpen(!menuOpen)} aria-expanded={menuOpen} aria-label="Toggle navigation">{menuOpen ? "×" : "☰"}</button>
            </div>
          </nav>
          {menuOpen && <div className="mobile-menu">{navigationLinks.map((link, index) => <SiteLink key={`${link.label}-${index}`} href={getHref(link.href)} onClick={() => setMenuOpen(false)}>{link.label}</SiteLink>)}</div>}
        </header>
      )}
      {sidebarEnabled && <div className="sidebar-track">
        <aside className="section-sidebar" aria-label="Sidebar" aria-hidden={!sidebarVisible} inert={sidebarVisible ? undefined : ""}>
          <div className="sidebar-topline">
            <Link className="sidebar-brand" to="/" aria-label={`${site.profile.name} home`}><span>{site.profile.name.slice(0, -Math.min(3, site.profile.name.length))}</span><b>{site.profile.name.slice(-Math.min(3, site.profile.name.length))}</b></Link>
            <button className="sidebar-hide-button" type="button" onClick={toggleSidebar} aria-label="Hide sidebar" title="Hide sidebar">
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
            </button>
          </div>
          <p className="sidebar-heading">{site.layout.sidebarTitle}</p>
          <nav aria-label="Sidebar navigation">{sidebarLinks.map((link, index) => <SiteLink key={`${link.label}-${index}`} href={getHref(link.href)}>{link.label}<span aria-hidden="true">↗</span></SiteLink>)}</nav>
          <div className="sidebar-bottom">
            <div className="sidebar-social-links">{site.contact.socialLinks.map((link) => <a className="social-link" key={link.label} href={link.href} aria-label={link.label} target={link.href.startsWith("http") ? "_blank" : undefined} rel={link.href.startsWith("http") ? "noreferrer" : undefined}><SocialIcon label={link.label} href={link.href} /></a>)}</div>
            <small>© {new Date().getFullYear()} {site.profile.name}</small>
          </div>
        </aside>
      </div>}
      {sidebarEnabled && !sidebarVisible && <button className="sidebar-show-button" type="button" onClick={toggleSidebar} aria-label="Show sidebar" title="Show sidebar">
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
      </button>}
      {children}
      {site.layout.showFooter && <Footer site={site} home={home} />}
    </div>
    </AuthContext.Provider>
  );
}

function Footer({ site, home }) {
  const getHref = (href) => href.startsWith("#") && !home ? `/${href}` : href;
  return <footer className="footer"><div className="container footer-inner">
    <div className="footer-copy"><p>© {new Date().getFullYear()} {site.profile.name}. {site.layout.footerText}</p><p>{site.layout.footerNote}</p></div>
    <nav className="footer-navigation" aria-label="Footer navigation">{(site.layout.footerLinks || []).map((link, index) => <SiteLink key={`${link.label}-${index}`} href={getHref(link.href)}>{link.label}</SiteLink>)}</nav>
    <div className="footer-links">{site.contact.socialLinks.map((link) => <a className="social-link" key={link.label} href={link.href} target={link.href.startsWith("http") ? "_blank" : undefined} rel={link.href.startsWith("http") ? "noreferrer" : undefined}><SocialIcon label={link.label} href={link.href} /><span>{link.label}</span></a>)}</div>
  </div></footer>;
}

function SocialIcon({ label, href }) {
  const service = `${label} ${href}`.toLowerCase();
  if (service.includes("github")) return <svg className="social-icon-filled" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 .8a11.2 11.2 0 0 0-3.54 21.83c.56.1.76-.24.76-.54v-2.1c-3.1.68-3.76-1.32-3.76-1.32-.5-1.3-1.24-1.65-1.24-1.65-1.02-.7.08-.69.08-.69 1.12.08 1.71 1.15 1.71 1.15 1 .1.76 2.32 3.68 1.65.1-.73.39-1.23.7-1.51-2.48-.28-5.09-1.24-5.09-5.52 0-1.22.44-2.22 1.15-3-.12-.28-.5-1.42.11-2.96 0 0 .94-.3 3.08 1.15a10.7 10.7 0 0 1 5.6 0c2.14-1.45 3.08-1.15 3.08-1.15.61 1.54.23 2.68.11 2.96.72.78 1.15 1.78 1.15 3 0 4.29-2.61 5.23-5.1 5.51.4.35.75 1.02.75 2.06v3.06c0 .3.2.65.76.54A11.2 11.2 0 0 0 12 .8Z" /></svg>;
  if (service.includes("linkedin")) return <svg className="social-icon-filled" aria-hidden="true" viewBox="0 0 24 24"><path d="M5.2 3.4a2.1 2.1 0 1 1 0 4.2 2.1 2.1 0 0 1 0-4.2ZM3.4 9h3.7v11.6H3.4V9Zm5.9 0h3.5v1.6h.1c.5-.9 1.7-1.9 3.5-1.9 3.8 0 4.5 2.4 4.5 5.5v6.4h-3.7v-5.7c0-1.4 0-3.2-2-3.2s-2.3 1.5-2.3 3.1v5.8H9.3V9Z" /></svg>;
  if (service.includes("instagram")) return <svg aria-hidden="true" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r=".8" fill="currentColor" stroke="none" /></svg>;
  if (service.includes("twitter") || service.includes("x.com")) return <svg className="social-icon-filled" aria-hidden="true" viewBox="0 0 24 24"><path d="M18.9 3h2.8l-6.1 7 7.2 11h-5.6l-4.4-6.7L7 21H4.2l6.5-7.5L3.8 3h5.7l4 6.2L18.9 3Zm-1 16h1.6L9 4.9H7.3L17.9 19Z" /></svg>;
  if (service.includes("email") || service.includes("mailto:")) return <svg aria-hidden="true" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></svg>;
  return <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9" /><path d="M18 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5" /></svg>;
}

function SearchField({ label, value, onChange }) {
  return <label className="search-field">
    <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></svg>
    <input type="search" aria-label={label} placeholder={label} value={value} onChange={(event) => onChange(event.target.value)} />
  </label>;
}

function AnimatedStat({ value }) {
  const match = String(value).match(/^(\D*?)([\d,]+)(\D*)$/);
  const target = match ? Number(match[2].replace(/,/g, "")) : null;
  const [count, setCount] = useState(() => target ? 1 : target || 0);

  useEffect(() => {
    if (target === null) return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || target === 0) {
      setCount(target);
      return undefined;
    }

    const start = performance.now();
    let frame;
    const animate = (now) => {
      const progress = Math.min((now - start) / 1100, 1);
      const eased = 1 - (1 - progress) ** 3;
      setCount(progress === 1 ? target : Math.min(target, Math.max(1, Math.floor(target * eased))));
      if (progress < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [target]);

  if (!match) return value;
  return `${match[1]}${count.toLocaleString()}${match[3]}`;
}

function BackToTop({ accent }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const updateVisibility = () => setVisible(window.scrollY > 320);
    window.addEventListener("scroll", updateVisibility, { passive: true });
    updateVisibility();
    return () => window.removeEventListener("scroll", updateVisibility);
  }, []);

  if (!visible) return null;
  return <button className="back-to-top" style={{ backgroundColor: accent }} aria-label="Back to top" title="Back to top" onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}>
    <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 19V5m-6 6 6-6 6 6" /></svg>
  </button>;
}

function SectionHeading({ eyebrow, title, action }) {
  return <div className="section-heading"><div><p className="eyebrow">{eyebrow}</p><h2>{title}</h2></div>{action}</div>;
}

function PublicReviews() {
  const { user, sessionChecked } = useAuth();
  const [reviews, setReviews] = useState([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api("/api/reviews").then((items) => {
      if (active) setReviews(items);
    }).catch((requestError) => {
      if (active) setError(requestError.message);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const submitReview = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const review = await api("/api/reviews", { method: "POST", body: JSON.stringify({ text }) });
      setReviews((items) => [review, ...items]);
      setText("");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  };

  const deleteReview = async (id) => {
    if (!window.confirm("Delete this review?")) return;
    setDeleting(id);
    setError("");
    try {
      await api(`/api/reviews/${encodeURIComponent(id)}`, { method: "DELETE" });
      setReviews((items) => items.filter((review) => review.id !== id));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setDeleting("");
    }
  };

  return <section className="section section-muted" id="reviews">
    <div className="container">
      <SectionHeading eyebrow="Community" title="Leave a review" />
      {user ? <form className="review-form" onSubmit={submitReview}>
        <label htmlFor="public-review">Your review</label>
        <textarea id="public-review" value={text} onChange={(event) => setText(event.target.value)} minLength={5} maxLength={1500} required placeholder="Share what you think about the portfolio…" />
        <div className="review-form-footer"><small>Shared publicly as {user.name} · {text.length}/1,500</small><button className="button" type="submit" disabled={submitting || text.trim().length < 5}>{submitting ? "Posting…" : "Post review"}</button></div>
      </form> : <div className="review-signin">
        <p>{sessionChecked ? "Sign in to share a review. Reviews are public and include your name and date." : "Checking your account…"}</p>
        {sessionChecked && <div className="button-row"><Link className="button" to="/register">Create account</Link><Link className="button button-outline" to="/login">Sign in</Link></div>}
      </div>}
      {error && <p className="review-error" role="alert">{error}</p>}
      {loading ? <p className="muted" role="status">Loading reviews…</p> : reviews.length ? <div className="public-review-list">
        {reviews.map((review) => <article className="public-review-card" key={review.id}>
          <div className="public-review-meta"><strong>{review.name}</strong><time dateTime={review.createdAt}>{new Date(review.createdAt).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })}</time>
            {review.canDelete && <button type="button" className="review-delete" disabled={deleting === review.id} onClick={() => deleteReview(review.id)}>{deleting === review.id ? "Deleting…" : "Delete"}</button>}
          </div>
          <p>{review.text}</p>
        </article>)}
      </div> : <p className="review-empty">No reviews yet. Be the first to share your thoughts.</p>}
    </div>
  </section>;
}

function LikeButton({ kind, id, className = "" }) {
  const { user, sessionChecked, likes, accountLoading, toggleLike } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const collection = kind === "project" ? likes.projects : likes.articles;
  const liked = collection.includes(id);
  const label = kind === "project" ? "project" : "article";

  const handleClick = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!sessionChecked) return;
    if (!user) {
      const destination = `${location.pathname}${location.search}`;
      navigate(`/login?next=${encodeURIComponent(destination)}`);
      return;
    }

    setPending(true);
    setError("");
    try {
      await toggleLike(kind, id, !liked);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setPending(false);
    }
  };

  return <span className={`like-control ${className}`}>
    <button className={`like-button${liked ? " is-liked" : ""}`} type="button" onClick={handleClick} disabled={!sessionChecked || pending || Boolean(user && accountLoading)} aria-label={user ? `${liked ? "Unlike" : "Like"} ${label}` : `Sign in to like this ${label}`} aria-pressed={liked} title={user ? `${liked ? "Unlike" : "Like"} ${label}` : `Sign in to like this ${label}`}>
      <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" /></svg>
    </button>
    {error && <small className="like-error" role="alert">{error}</small>}
  </span>;
}

function ProjectCard({ project, compact = false }) {
  return <article className={`project-card ${compact ? "project-card-compact" : ""}`}>
    <LikeButton kind="project" id={project.id} className="card-like" />
    <Link className="project-image" to={`/case-study/${project.id}`}><img src={project.image} alt={project.title} loading="lazy" /></Link>
    <div className="card-content"><div className="tag-row">{(project.tags || []).slice(0, 3).map((tag) => <span className="tag" key={tag}>{tag}</span>)}</div>
      <Link to={`/case-study/${project.id}`}><h3>{project.title}</h3></Link>
      <p>{project.description}</p>
      <div className="card-foot"><Link className="text-link" to={`/case-study/${project.id}`}>View case study <span>↗</span></Link><small>{project.year}</small></div>
    </div>
  </article>;
}

function PostCard({ post, featured = false }) {
  return <article className={`post-card ${featured ? "post-featured" : ""}`}>
    <LikeButton kind="article" id={post.id} className="card-like" />
    <Link className="post-image" to={`/blog/${post.id}`}><img src={post.image} alt={post.title} loading="lazy" /></Link>
    <div className="post-copy"><div className="post-meta"><span className="tag">{post.category}</span><span>{post.date}</span></div>
      <Link to={`/blog/${post.id}`}><h3>{post.title}</h3></Link><p>{post.excerpt}</p>
      <Link className="text-link" to={`/blog/${post.id}`}>Read article <span>↗</span></Link>
    </div>
  </article>;
}

function HomePage({ site }) {
  const projectIds = Array.isArray(site.layout.homepageProjectIds)
    ? site.layout.homepageProjectIds
    : site.projects.filter((project) => project.featured).slice(0, 3).map((project) => project.id);
  const postIds = Array.isArray(site.layout.homepagePostIds)
    ? site.layout.homepagePostIds
    : site.posts.slice(0, 3).map((post) => post.id);
  const featuredProjects = projectIds.map((id) => site.projects.find((project) => project.id === id)).filter(Boolean).slice(0, 3);
  const featuredPosts = postIds.map((id) => site.posts.find((post) => post.id === id)).filter(Boolean).slice(0, 3);
  const sections = site.layout.sections;
  const sectionContent = {
    services: sections.services && <section className="section section-muted" id="services"><div className="container"><SectionHeading eyebrow={site.copy.services.eyebrow} title={site.copy.services.title} />
      <div className="service-grid">{site.services.map((service, index) => <article className={`service-card service-${index % 3}`} key={service.id}><span className="service-index">0{index + 1}</span><h3>{service.title}</h3><p>{service.description}</p></article>)}</div>
    </div></section>,
    work: sections.work && <section className="section" id="work"><div className="container"><SectionHeading eyebrow={site.copy.work.eyebrow} title={site.copy.work.title} action={<Link className="text-link" to="/projects">All projects ↗</Link>} />
      <div className="project-grid">{featuredProjects.map((project) => <ProjectCard key={project.id} project={project} />)}</div>
    </div></section>,
    blog: sections.blog && <section className="section section-muted" id="blog"><div className="container"><SectionHeading eyebrow={site.copy.blog.eyebrow} title={site.copy.blog.title} action={<Link className="text-link" to="/blog">All articles ↗</Link>} />
      <div className="post-grid">{featuredPosts.map((post) => <PostCard key={post.id} post={post} />)}</div>
    </div></section>,
    about: sections.about && <section className="section section-muted" id="about"><div className="container about-grid">
      <div className="about-photo"><img src={site.profile.portrait} alt={site.profile.name} loading="lazy" /></div>
      <div><p className="eyebrow">{site.copy.about.eyebrow} · {site.profile.location}</p><h2>{site.profile.aboutTitle}</h2><p>{site.profile.about}</p><p>{site.profile.aboutExtra}</p><div className="skill-list">{site.profile.skills.map((skill) => <span className="tag" key={skill}>{skill}</span>)}</div></div>
    </div></section>,
    contact: sections.contact && <section className="contact-section" id="contact"><div className="container contact-inner"><div><p className="eyebrow">Have a good one in mind?</p><h2>{site.contact.title}</h2><p>{site.contact.description}</p></div><div className="contact-actions"><a className="button button-light" href={`mailto:${site.profile.email}`}>{site.profile.email} ↗</a><p>{site.contact.socialLinks.map((link) => <a className="social-link" key={link.label} href={link.href} target={link.href.startsWith("http") ? "_blank" : undefined} rel={link.href.startsWith("http") ? "noreferrer" : undefined}><SocialIcon label={link.label} href={link.href} /><span>{link.label}</span><span aria-hidden="true">↗</span></a>)}</p></div></div></section>
  };
  const configuredOrder = site.layout.sectionOrder || ["services", "work", "blog", "about", "reviews", "contact"];
  const sectionOrder = [...configuredOrder.filter((key) => key !== "reviews"), ...Object.keys(sectionContent).filter((key) => !configuredOrder.includes(key))];
  return <main>
    <section className="hero" id="hero"><div className="hero-glow" /><div className="container hero-grid">
      <div className="hero-copy"><p className="eyebrow">{site.profile.availability}</p><h1>{site.profile.greeting} <span>{site.profile.name}</span></h1>
        <p className="hero-role">{site.profile.role}</p><p className="hero-description">{site.profile.intro}</p>
        <div className="button-row"><SiteLink className="button" href="#work">Explore my work <span>↓</span></SiteLink><SiteLink className="button button-outline" href="#contact">Let's talk</SiteLink></div>
        <div className="stats">{site.profile.stats.map((stat) => <div key={stat.label}><strong><AnimatedStat value={stat.value} /></strong><span>{stat.label}</span></div>)}</div>
      </div>
      <div className="hero-portrait"><img src={site.profile.portrait} alt={site.profile.name} /><Link className="portrait-note" to="/projects">✦ Open to projects</Link></div>
    </div></section>

    {sectionOrder.map((key) => <Fragment key={key}>{sectionContent[key]}</Fragment>)}
    {sections.reviews && <PublicReviews />}
  </main>;
}

function ProjectsPage({ site }) {
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const categories = useMemo(() => ["all", ...new Set(site.projects.map((project) => project.category))], [site.projects]);
  const categoryLabel = (category) => category === "all" ? "All work" : site.projects.find((project) => project.category === category)?.categoryLabel || category;
  const normalizedQuery = query.trim().toLowerCase();
  const projects = site.projects.filter((project) => {
    const matchesCategory = filter === "all" || project.category === filter;
    const searchableText = [project.title, project.description, project.categoryLabel, project.year, ...(project.tags || [])].join(" ").toLowerCase();
    return matchesCategory && searchableText.includes(normalizedQuery);
  });
  const pageSize = 5;
  const pageCount = Math.max(1, Math.ceil(projects.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleProjects = projects.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const updateQuery = (value) => { setQuery(value); setPage(1); };
  const updateFilter = (value) => { setFilter(value); setPage(1); };
  return <main className="page-main"><section className="page-intro container"><p className="eyebrow">{site.copy.projectsPage.eyebrow}</p><h1>{site.copy.projectsPage.title}</h1><p>{site.copy.projectsPage.description}</p>
    <div className="listing-tools"><SearchField label="Search projects" value={query} onChange={updateQuery} />
      <div className="filter-row">{categories.map((category) => <button key={category} className={filter === category ? "filter active" : "filter"} onClick={() => updateFilter(category)}>{categoryLabel(category)}</button>)}</div>
    </div>
  </section><section className="container section-top">{projects.length ? <><div className="project-grid">{visibleProjects.map((project) => <ProjectCard key={project.id} project={project} />)}</div><Pagination page={currentPage} pageCount={pageCount} onPageChange={setPage} label="projects" /></> : <p className="empty-results" role="status">No projects match your search.</p>}</section></main>;
}

function BlogPage({ site }) {
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const categories = ["all", ...new Set(site.posts.map((post) => post.category.toLowerCase()))];
  const normalizedQuery = query.trim().toLowerCase();
  const posts = site.posts.filter((post) => {
    const matchesCategory = category === "all" || post.category.toLowerCase() === category;
    const searchableText = [post.title, post.excerpt, post.category, post.date, post.readTime].join(" ").toLowerCase();
    return matchesCategory && searchableText.includes(normalizedQuery);
  });
  const pageSize = 5;
  const pageCount = Math.max(1, Math.ceil(posts.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visiblePosts = posts.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const updateQuery = (value) => { setQuery(value); setPage(1); };
  const updateCategory = (value) => { setCategory(value); setPage(1); };
  return <main className="page-main"><section className="page-intro container"><p className="eyebrow">{site.copy.blogPage.eyebrow}</p><h1>{site.copy.blogPage.title}</h1><p>{site.copy.blogPage.description}</p>
    <div className="listing-tools"><SearchField label="Search articles" value={query} onChange={updateQuery} />
      <div className="filter-row">{categories.map((item) => <button key={item} className={category === item ? "filter active" : "filter"} onClick={() => updateCategory(item)}>{item === "all" ? "All topics" : item}</button>)}</div>
    </div>
  </section><section className="container section-top">{posts.length ? <><div className="post-grid">{visiblePosts.map((post) => <PostCard key={post.id} post={post} />)}</div><Pagination page={currentPage} pageCount={pageCount} onPageChange={setPage} label="articles" /></> : <p className="empty-results" role="status">No articles match your search.</p>}</section></main>;
}

function useMemberDetails(kind, id) {
  const [result, setResult] = useState({ loading: true, required: false, error: "", item: null });
  useEffect(() => {
    let active = true;
    api("/api/members/details")
      .then((details) => {
        const collection = kind === "post" ? details.posts : details.projects;
        const item = collection.find((entry) => entry.id === id);
        if (active) setResult({ loading: false, required: false, error: "", item: item || null });
      })
      .catch((error) => {
        if (!active) return;
        if (error.status === 401) setResult({ loading: false, required: true, error: "", item: null });
        else setResult({ loading: false, required: false, error: error.message, item: null });
      });
    return () => { active = false; };
  }, [kind, id]);
  return result;
}

function MemberGate({ kind }) {
  const location = useLocation();
  const destination = encodeURIComponent(location.pathname);
  return <section className="member-gate"><span className="gate-lock">⌑</span><p className="eyebrow">Members-only details</p>
    <h1>Unlock the full {kind}</h1>
    <p>Register and activate your email to read the full project breakdowns and developer articles. It’s free to create an account.</p>
    <div className="button-row"><Link className="button" to={`/register?next=${destination}`}>Create free account</Link><Link className="button button-outline" to={`/login?next=${destination}`}>Sign in</Link></div>
  </section>;
}

function renderRichContent(content) {
  return content.split(/\n{2,}/).filter(Boolean).flatMap((block, index) => {
    const [firstLine, ...remainingLines] = block.split("\n");
    if (!firstLine.startsWith("## ")) return [<p key={`p-${index}`}>{block}</p>];
    return [
      <h2 key={`h-${index}`}>{firstLine.slice(3)}</h2>,
      ...(remainingLines.length ? [<p key={`p-${index}`}>{remainingLines.join(" ")}</p>] : [])
    ];
  });
}

function VisitWebsite({ site, item }) {
  const website = (site.websites || []).find((entry) => entry.id === item.websiteId);
  if (!website) return null;
  return <a className="button visit-website-button" href={website.url} target="_blank" rel="noopener noreferrer">Visit website <span aria-hidden="true">↗</span></a>;
}

function ArticlePage({ site }) {
  const { id } = useParams();
  const access = useMemberDetails("post", id);
  const summary = site.posts.find((item) => item.id === id);
  const post = access.item || summary;
  if (access.loading) return <main className="article-page"><div className="article-content"><p className="muted">Checking your account…</p></div></main>;
  if (!summary) return <NotFound title="Article not found" />;
  if (access.required) return <main className="article-page"><div className="article-content"><MemberGate kind="article" /></div></main>;
  if (access.error) return <main className="article-page"><div className="article-content"><p className="auth-error" role="alert">{access.error}</p></div></main>;
  if (!post) return <NotFound title="Article not found" />;
  if (!access.item) return <main className="article-page"><div className="article-content"><MemberGate kind="article" /></div></main>;
  return <main className="article-page"><article className="article-content">
    <Link className="back-link" to="/blog">← {site.copy.articleBack}</Link><div className="post-meta"><span className="tag">{post.category}</span><span>{post.date} · {post.readTime}</span></div>
    <div className="article-title-row"><h1>{post.title}</h1><LikeButton kind="article" id={post.id} className="detail-like" /></div><p className="article-lede">{post.excerpt}</p><img className="article-cover" src={post.image} alt={post.title} />
    <div className="rich-copy">{renderRichContent(post.content)}</div><VisitWebsite site={site} item={post} />
  </article></main>;
}

function CaseStudyPage({ site }) {
  const { id } = useParams();
  const access = useMemberDetails("project", id);
  const summary = site.projects.find((item) => item.id === id);
  const project = access.item || summary;
  if (access.loading) return <main className="article-page"><div className="article-content"><p className="muted">Checking your account…</p></div></main>;
  if (!summary) return <NotFound title="Project not found" />;
  if (access.required) return <main className="article-page"><div className="article-content"><MemberGate kind="case study" /></div></main>;
  if (access.error) return <main className="article-page"><div className="article-content"><p className="auth-error" role="alert">{access.error}</p></div></main>;
  if (!project) return <NotFound title="Project not found" />;
  if (!access.item) return <main className="article-page"><div className="article-content"><MemberGate kind="case study" /></div></main>;
  return <main className="article-page"><article className="article-content">
    <Link className="back-link" to="/projects">← All projects</Link><p className="eyebrow">{project.categoryLabel} · {project.year}</p><div className="article-title-row"><h1>{project.title}</h1><LikeButton kind="project" id={project.id} className="detail-like" /></div><p className="article-lede">{project.description}</p>
    <img className="article-cover" src={project.image} alt={project.title} /><div className="rich-copy"><h2>{site.copy.projectOverview}</h2>{renderRichContent(project.caseStudy)}<h2>{site.copy.projectTools}</h2><div className="skill-list project-technology-list">{project.tags.map((tag) => <span className="tag" key={tag}>{tag}</span>)}</div></div>
    <div className="project-detail-actions"><VisitWebsite site={site} item={project} /><Link className="button button-outline" to="/projects">Explore more projects</Link></div>
  </article></main>;
}

function MePage({ site }) {
  const { user, profile, sessionChecked, accountLoading, accountError, likes } = useAuth();
  const account = profile || user;
  const projects = site.projects.filter((project) => likes.projects.includes(project.id));
  const articles = site.posts.filter((post) => likes.articles.includes(post.id));

  if (!sessionChecked) return <main className="page-main container"><p className="muted" role="status">Checking your account…</p></main>;
  if (!user) return <main className="page-main container not-found"><p className="eyebrow">Your account</p><h1>Sign in to view your profile</h1><p>Your registration details and liked projects and articles will appear here.</p><Link className="button" to="/login?next=%2Fme">Sign in</Link></main>;

  return <main className="page-main me-page">
    <section className="page-intro container"><p className="eyebrow">Your account</p><h1>Me</h1><p>Your registration details and the projects and articles you have saved.</p></section>
    <div className="container me-content">
      {accountError && <p className="auth-error" role="alert">{accountError}</p>}
      <section className="account-summary">
        <p className="eyebrow">Profile</p><h2>{account?.name || "Your account"}</h2>
        <dl><div><dt>Name</dt><dd>{account?.name || "—"}</dd></div><div><dt>Email</dt><dd>{account?.email || "—"}</dd></div>
          <div><dt>Account type</dt><dd>{account?.role || "member"}</dd></div>
          {account?.createdAt && <div><dt>Joined</dt><dd>{new Date(account.createdAt).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })}</dd></div>}
        </dl>
      </section>
      {accountLoading ? <p className="muted" role="status">Loading your saved items…</p> : <>
        <section className="me-collection"><div className="section-heading"><div><p className="eyebrow">Saved work</p><h2>Liked Projects</h2></div><span>{projects.length}</span></div>
          {projects.length ? <div className="project-grid">{projects.map((project) => <ProjectCard key={project.id} project={project} />)}</div> : <p className="empty-results">You have not liked any projects yet.</p>}
        </section>
        <section className="me-collection"><div className="section-heading"><div><p className="eyebrow">Saved writing</p><h2>Liked Articles</h2></div><span>{articles.length}</span></div>
          {articles.length ? <div className="post-grid">{articles.map((post) => <PostCard key={post.id} post={post} />)}</div> : <p className="empty-results">You have not liked any articles yet.</p>}
        </section>
      </>}
    </div>
  </main>;
}

function NotFound({ title }) {
  return <main className="page-main container not-found"><p className="eyebrow">404</p><h1>{title}</h1><Link className="button" to="/">Return home</Link></main>;
}

function Loading({ error }) {
  return <main className="loading-state"><div className="loading-mark">✳</div><h1>{error ? "The portfolio could not load" : "Loading portfolio…"}</h1>{error && <p>{error} Check that the backend server is running, then refresh.</p>}</main>;
}

function useScrollReveal(pathname, site) {
  useEffect(() => {
    if (!site || !("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.dataset.reveal = "visible";
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -24px 0px" });
    const selector = [
      ".hero-copy", ".hero-portrait", ".stats > div", ".section-heading",
      ".service-card", ".project-card", ".about-grid > div", ".review-card", ".post-card",
      ".contact-inner > div", ".page-intro > *", ".article-content > *", ".member-gate",
      ".footer-inner > *", ".admin-card", ".admin-metrics article", ".auth-panel"
    ].join(",");

    const revealElements = (root) => {
      const elements = [...(root.nodeType === 1 && root.matches(selector) ? [root] : []), ...root.querySelectorAll(selector)];
      elements.forEach((element, index) => {
        if (element.dataset.reveal === "visible") return;
        if (!element.dataset.reveal) {
          element.dataset.reveal = "pending";
          element.dataset.revealDirection = index % 2 === 0 ? "left" : "right";
          element.style.setProperty("--reveal-delay", `${(index % 3) * 80}ms`);
        }
        observer.observe(element);
      });
    };
    revealElements(document);

    const mutations = new MutationObserver((records) => {
      records.forEach((record) => record.addedNodes.forEach((node) => {
        if (node.nodeType === 1) revealElements(node);
      }));
    });
    mutations.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      mutations.disconnect();
    };
  }, [pathname, site]);
}

export default function App() {
  const { site, setSite, error } = useSite();
  const { dark, toggle } = useTheme(site);
  const location = useLocation();
  useScrollReveal(location.pathname, site);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  useEffect(() => {
    if (!site) return;
    const path = location.pathname;
    const post = path.startsWith("/blog/") ? site?.posts.find((item) => item.id === path.slice("/blog/".length)) : null;
    const project = path.startsWith("/case-study/") ? site?.projects.find((item) => item.id === path.slice("/case-study/".length)) : null;
    const title = path === "/"
      ? `${site.profile.name} — ${site.profile.role}`
      : path === "/projects"
        ? `${site.copy.projectsPage.title} — ${site.profile.name}`
        : path === "/blog"
          ? `${site.copy.blogPage.title} — ${site.profile.name}`
          : path === "/me"
            ? `Me — ${site.profile.name}`
          : post?.title || project?.title || ({
            "/login": "Sign in",
            "/register": "Create account",
            "/forgot-password": "Reset password",
            "/activate": "Activate account",
            "/reset-password": "Choose a new password",
            "/resend-activation": "Resend activation"
          }[path] || (path.startsWith("/admin") ? "Admin" : "Not found"));
    document.title = title;
  }, [location.pathname, site]);

  if (!site) return <Loading error={error} />;
  if (location.pathname.startsWith("/admin")) return <><Admin site={site} setSite={setSite} api={api} dark={dark} toggle={toggle} /><BackToTop accent={site.theme.accent} /></>;
  const authRoute = {
    "/login": "login",
    "/register": "register",
    "/forgot-password": "forgot",
    "/activate": "activate",
    "/reset-password": "reset-password",
    "/resend-activation": "resend-activation"
  }[location.pathname];
  if (authRoute) return <><AuthPage api={api} site={site} dark={dark} toggle={toggle} mode={authRoute} /><BackToTop accent={site.theme.accent} /></>;

  return <SiteShell site={site} dark={dark} toggle={toggle}>
    <Routes>
      <Route path="/" element={<HomePage site={site} />} />
      <Route path="/projects" element={<ProjectsPage site={site} />} />
      <Route path="/blog" element={<BlogPage site={site} />} />
      <Route path="/me" element={<MePage site={site} />} />
      <Route path="/blog/:id" element={<ArticlePage site={site} />} />
      <Route path="/case-study/:id" element={<CaseStudyPage site={site} />} />
      <Route path="*" element={<NotFound title="Page not found" />} />
    </Routes>
    <BackToTop accent={site.theme.accent} />
  </SiteShell>;
}
