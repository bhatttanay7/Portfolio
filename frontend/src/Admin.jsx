import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Swal from "sweetalert2";
import "sweetalert2/dist/sweetalert2.min.css";
import AuthPage from "./Auth.jsx";
import Pagination from "./Pagination.jsx";

const copy = (value) => JSON.parse(JSON.stringify(value));

function Field({ label, value, onChange, multiline = false, type = "text", hint }) {
  const Control = multiline ? "textarea" : "input";
  return <label className="admin-field"><span>{label}</span>
    <Control type={multiline ? undefined : type} value={value ?? ""} onChange={(event) => onChange(event.target.value)} />
    {hint && <small>{hint}</small>}
  </label>;
}

function Toggle({ label, checked, onChange }) {
  return <label className="toggle-row"><span>{label}</span><input type="checkbox" checked={Boolean(checked)} onChange={(event) => onChange(event.target.checked)} /><i /></label>;
}

function LinkListEditor({ title, links, onChange }) {
  const updateLink = (index, key, value) => onChange(links.map((link, linkIndex) => linkIndex === index ? { ...link, [key]: value } : link));
  const moveLink = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= links.length) return;
    const next = [...links];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };
  return <section className="admin-card">
    <div className="admin-card-heading"><div><p className="eyebrow">Edit links</p><h2>{title}</h2></div><button className="button button-outline" onClick={() => onChange([...links, { label: "New link", href: "/" }])}>+ Add link</button></div>
    {links.map((link, index) => <div className="managed-link-item" key={`${link.label}-${index}`}>
      <Field label="Link label" value={link.label} onChange={(value) => updateLink(index, "label", value)} />
      <Field label="Destination" value={link.href} onChange={(value) => updateLink(index, "href", value)} />
      <div className="managed-link-actions">
        <button type="button" className="remove-button" aria-label={`Move ${link.label} up`} disabled={index === 0} onClick={() => moveLink(index, -1)}>↑</button>
        <button type="button" className="remove-button" aria-label={`Move ${link.label} down`} disabled={index === links.length - 1} onClick={() => moveLink(index, 1)}>↓</button>
        <button type="button" className="remove-button" onClick={() => onChange(links.filter((_, linkIndex) => linkIndex !== index))}>Remove</button>
      </div>
    </div>)}
  </section>;
}

function WebsiteManager({ websites, onChange, onRemove }) {
  const updateWebsite = (index, key, value) => onChange(websites.map((website, websiteIndex) => websiteIndex === index ? { ...website, [key]: value } : website));
  const addWebsite = () => onChange([...websites, { id: `website-${crypto.randomUUID()}`, label: "", url: "" }]);

  return <section className="admin-card">
    <div className="admin-card-heading"><div><p className="eyebrow">External destinations</p><h2>Manage websites</h2></div><button type="button" className="button button-outline" onClick={addWebsite}>+ Add website</button></div>
    <p className="muted">Add a site here, then select it in a project or article to show a Visit website button on its detail page.</p>
    {websites.length === 0 && <p className="empty-results">No websites added yet.</p>}
    {websites.map((website, index) => <div className="managed-website-item" key={website.id}>
      <Field label="Website name" value={website.label} onChange={(value) => updateWebsite(index, "label", value)} />
      <Field label="Website URL" value={website.url} onChange={(value) => updateWebsite(index, "url", value)} type="url" hint="Include https:// or http://." />
      <button type="button" className="remove-button" onClick={() => onRemove(website.id)}>Remove</button>
    </div>)}
  </section>;
}

const contentDefinitions = {
  services: {
    title: "Services",
    fields: [["title", "Service title"], ["description", "Description", "long"]]
  },
  projects: {
    title: "Projects",
    fields: [["title", "Project title"], ["category", "Category"], ["categoryLabel", "Category label"], ["year", "Month & year"], ["image", "Image URL"], ["description", "Description", "long"], ["tags", "Tags (comma separated)", "list"], ["caseStudy", "Case study overview", "long"], ["websiteId", "Visit website", "website"]]
  },
  posts: {
    title: "Articles",
    fields: [["title", "Article title"], ["category", "Category"], ["date", "Publish date"], ["readTime", "Reading time"], ["image", "Image URL"], ["excerpt", "Excerpt", "long"], ["content", "Article content (use ## for headings)", "long"], ["websiteId", "Visit website", "website"]]
  }
};

function CollectionEditor({ name, value, onChange, websites = [] }) {
  const definition = contentDefinitions[name];
  const [page, setPage] = useState(1);
  const pageSize = 5;
  const pageCount = Math.max(1, Math.ceil(value.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pageItems = value.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);

  const updateItem = (index, key, next) => onChange(value.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: next } : item));
  const addItem = () => {
    const item = Object.fromEntries(definition.fields.filter(([key]) => key !== "featured").map(([key]) => [key, ""]));
    item.id = `${name}-${Date.now()}`;
    if (name === "projects") {
      item.category = "other";
      item.categoryLabel = "Other";
      item.tags = [];
      item.featured = false;
      item.year = new Date().toLocaleDateString(undefined, { month: "long", year: "numeric" });
    }
    if (name === "posts") {
      item.category = "Design";
      item.date = new Date().toLocaleDateString();
      item.readTime = "5 min read";
      item.content = "";
    }
    const nextValue = [...value, item];
    onChange(nextValue);
    setPage(Math.ceil(nextValue.length / pageSize));
  };

  return <section className="admin-card"><div className="admin-card-heading"><div><p className="eyebrow">Manage content</p><h2>{definition.title}</h2></div><button className="button button-outline" onClick={addItem}>+ Add {name === "posts" ? "article" : name.slice(0, -1)}</button></div>
    {pageItems.map((item, visibleIndex) => {
      const index = (currentPage - 1) * pageSize + visibleIndex;
      return <details className="editor-item" key={item.id || index} open={visibleIndex === 0}>
      <summary><span>{item.title || item.name || `New ${name.slice(0, -1)}`}</span><button type="button" className="remove-button" aria-label={`Remove ${item.title || item.name || "item"}`} onClick={(event) => { event.preventDefault(); onChange(value.filter((_, itemIndex) => itemIndex !== index)); }}>Remove</button></summary>
      <div className="editor-fields">{definition.fields.map(([key, label, type]) => {
        if (type === "toggle") return <Toggle key={key} label={label} checked={item[key]} onChange={(next) => updateItem(index, key, next)} />;
        if (type === "list") return <Field key={key} label={label} value={(item[key] || []).join(", ")} onChange={(next) => updateItem(index, key, next.split(",").map((tag) => tag.trim()).filter(Boolean))} />;
        if (type === "website") return <label className="admin-field" key={key}><span>{label}</span><select value={item[key] || ""} onChange={(event) => updateItem(index, key, event.target.value)}><option value="">No website link</option>{websites.map((website) => <option key={website.id} value={website.id}>{website.label || website.url || "Unnamed website"}</option>)}</select>{websites.length === 0 && <small>Add a website in Manage websites first.</small>}</label>;
        return <Field key={key} label={label} value={item[key]} multiline={type === "long"} onChange={(next) => updateItem(index, key, next)} />;
      })}</div>
    </details>;
    })}
    <Pagination page={currentPage} pageCount={pageCount} onPageChange={setPage} label={definition.title.toLowerCase()} />
  </section>;
}

function HomepageSelectionEditor({ title, items, selectedIds, onChange }) {
  const slots = Math.min(3, items.length);
  const selected = Array.isArray(selectedIds) ? selectedIds.slice(0, slots) : [];
  const validSelected = selected.filter((id) => items.some((item) => item.id === id));
  const updateSelection = (index, id) => {
    const next = Array.from({ length: slots }, (_, itemIndex) => selected[itemIndex] || "");
    next[index] = id;
    onChange(next.filter(Boolean));
  };

  return <section className="admin-card homepage-selection-editor">
    <div className="admin-card-heading"><div><p className="eyebrow">Homepage picks</p><h2>{title}</h2></div></div>
    <p className="muted">{items.length >= 3 ? "Select three distinct items." : "Select every available item."} Their order here determines their order on the homepage.</p>
    {items.length === 0 ? <p className="empty-results">Add an item before selecting homepage picks.</p> : Array.from({ length: slots }, (_, index) => {
      const current = selected[index] || "";
      return <label className="admin-field" key={index}><span>Homepage pick {index + 1}</span>
        <select value={current} onChange={(event) => updateSelection(index, event.target.value)}>
          <option value="" disabled={Boolean(current)}>Choose an item</option>
          {items.map((item) => <option key={item.id} value={item.id} disabled={selected.some((id, selectedIndex) => selectedIndex !== index && id === item.id)}>{item.title || item.name || item.id}</option>)}
        </select>
      </label>;
    })}
    <small>{validSelected.length} of {slots} homepage picks selected.</small>
  </section>;
}

function Admin({ site, setSite, api, dark, toggle }) {
  const [draft, setDraft] = useState(() => copy(site));
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [tab, setTab] = useState("overview");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    api("/api/admin/session").then(async () => {
      const currentSite = await api("/api/admin/site");
      if (!active) return;
      setAuthenticated(true);
      setSite(currentSite);
    }).catch(() => { if (active) setAuthenticated(false); }).finally(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => { setDraft(copy(site)); }, [site]);

  const setPath = (path, value) => {
    setDraft((current) => {
      const next = copy(current);
      let target = next;
      for (const key of path.slice(0, -1)) target = target[key];
      target[path[path.length - 1]] = value;
      return next;
    });
    setError("");
  };

  const isDirty = JSON.stringify(draft) !== JSON.stringify(site);

  const save = async () => {
    const alertTheme = {
      background: dark ? "#202023" : "#fff",
      color: dark ? "#f5f4f3" : "#28272b",
      confirmButtonColor: site.theme.accent
    };
    const confirmation = await Swal.fire({
      ...alertTheme,
      title: "Apply your changes?",
      text: "This will update the live portfolio.",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Apply changes",
      cancelButtonText: "Keep editing",
      reverseButtons: true
    });
    if (!confirmation.isConfirmed) return;

    setSaving(true);
    setError("");
    try {
      const saved = await api("/api/admin/site", { method: "PUT", body: JSON.stringify(draft) });
      setSite(saved);
      setDraft(copy(saved));
      await Swal.fire({
        ...alertTheme,
        title: "Changes applied",
        text: "Your portfolio has been updated.",
        icon: "success",
        confirmButtonText: "Done"
      });
    } catch (requestError) {
      await Swal.fire({
        ...alertTheme,
        title: "Could not apply changes",
        text: requestError.message,
        icon: "error",
        confirmButtonText: "OK"
      });
    } finally {
      setSaving(false);
    }
  };

  const logout = async () => {
    try {
      await api("/api/admin/logout", { method: "POST" });
      setAuthenticated(false);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const finishLogin = async () => {
    await api("/api/admin/session");
    const currentSite = await api("/api/admin/site");
    setSite(currentSite);
    setDraft(copy(currentSite));
    setAuthenticated(true);
  };

  if (checking) return <main className="loading-state"><div className="loading-mark">✳</div><h1>Checking admin access…</h1></main>;
  if (!authenticated) return <AuthPage api={api} site={site} dark={dark} toggle={toggle} mode="login" adminRedirect onLogin={finishLogin} />;

  const tabs = [["overview", "Overview"], ["profile", "Profile"], ["content", "Content"], ["websites", "Manage websites"], ["layout", "Layout & theme"]];
  const nav = draft.navigation;
  const sectionOrder = draft.layout.sectionOrder || Object.keys(draft.layout.sections);
  const moveSection = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= sectionOrder.length) return;
    const next = [...sectionOrder];
    [next[index], next[target]] = [next[target], next[index]];
    setPath(["layout", "sectionOrder"], next);
  };
  const removeWebsite = (id) => {
    setDraft((current) => ({
      ...current,
      websites: (current.websites || []).filter((website) => website.id !== id),
      projects: current.projects.map((project) => project.websiteId === id ? { ...project, websiteId: "" } : project),
      posts: current.posts.map((post) => post.websiteId === id ? { ...post, websiteId: "" } : post)
    }));
    setError("");
  };

  return <div className="admin-app" style={{ "--accent": site.theme.accent, "--accent-hover": site.theme.accentHover }}>
    <aside className="admin-sidebar"><Link className="admin-brand" to="/">✳ <span>folio<span> / admin</span></span></Link>
      <nav aria-label="Admin navigation">{tabs.map(([id, label]) => <button key={id} className={tab === id ? "admin-nav active" : "admin-nav"} onClick={() => setTab(id)}>{label}</button>)}</nav>
      <div className="admin-sidebar-bottom"><Link to="/" className="admin-nav">↗ View website</Link><button className="admin-nav" onClick={logout}>Sign out</button></div>
    </aside>
    <main className="admin-main"><header className="admin-topbar"><div><p className="eyebrow">Website settings</p><h1>{tabs.find(([id]) => id === tab)?.[1]}</h1></div><button className="button" onClick={save} disabled={saving || !isDirty}>{saving ? "Applying…" : "Apply changes"}</button></header>
      {error && <p className="admin-error" role="alert">{error}</p>}
      {tab === "overview" && <div className="admin-overview"><section className="admin-card welcome-card"><p className="eyebrow">Your portfolio, your way</p><h2>Make it yours.</h2><p>Update your profile, projects, writing, colors, navigation, and layout from one place. Every change is stored by the backend and reflected on the public site.</p><button className="button" onClick={() => setTab("content")}>Edit your content ↗</button></section>
        <div className="admin-metrics"><article><strong>{draft.projects.length}</strong><span>Projects</span></article><article><strong>{draft.posts.length}</strong><span>Articles</span></article><article><strong>{draft.services.length}</strong><span>Services</span></article></div>
        <section className="admin-card"><div className="admin-card-heading"><div><p className="eyebrow">Quick status</p><h2>Website components</h2></div><button className="admin-action-button" onClick={() => setTab("layout")}>Adjust layout <span aria-hidden="true">→</span></button></div><div className="status-list"><span>Navigation <b>Active · {draft.navigation.length} links</b></span><span>Sidebar <b>{draft.layout.showSidebar ? "Visible" : "Hidden"}</b></span><span>Footer <b>{draft.layout.showFooter ? "Visible" : "Hidden"}</b></span><span>Theme accent <b><i className="color-dot" style={{ background: draft.theme.accent }} />{draft.theme.accent}</b></span></div></section>
      </div>}

      {tab === "profile" && <div className="admin-stack">
        <section className="admin-card"><div className="admin-card-heading"><div><p className="eyebrow">Labels and page headings</p><h2>Page copy</h2></div></div><div className="editor-fields">
          <Field label="Services section eyebrow" value={draft.copy.services.eyebrow} onChange={(value) => setPath(["copy", "services", "eyebrow"], value)} />
          <Field label="Services section title" value={draft.copy.services.title} onChange={(value) => setPath(["copy", "services", "title"], value)} />
          <Field label="Work section eyebrow" value={draft.copy.work.eyebrow} onChange={(value) => setPath(["copy", "work", "eyebrow"], value)} />
          <Field label="Work section title" value={draft.copy.work.title} onChange={(value) => setPath(["copy", "work", "title"], value)} />
          <Field label="About eyebrow" value={draft.copy.about.eyebrow} onChange={(value) => setPath(["copy", "about", "eyebrow"], value)} />
          <Field label="Reviews section eyebrow" value={draft.copy.reviews.eyebrow} onChange={(value) => setPath(["copy", "reviews", "eyebrow"], value)} />
          <Field label="Reviews section title" value={draft.copy.reviews.title} onChange={(value) => setPath(["copy", "reviews", "title"], value)} />
          <Field label="Blog section eyebrow" value={draft.copy.blog.eyebrow} onChange={(value) => setPath(["copy", "blog", "eyebrow"], value)} />
          <Field label="Blog section title" value={draft.copy.blog.title} onChange={(value) => setPath(["copy", "blog", "title"], value)} />
          <Field label="Projects page eyebrow" value={draft.copy.projectsPage.eyebrow} onChange={(value) => setPath(["copy", "projectsPage", "eyebrow"], value)} />
          <Field label="Projects page title" value={draft.copy.projectsPage.title} onChange={(value) => setPath(["copy", "projectsPage", "title"], value)} />
          <Field label="Projects page description" value={draft.copy.projectsPage.description} onChange={(value) => setPath(["copy", "projectsPage", "description"], value)} multiline />
          <Field label="Blog page eyebrow" value={draft.copy.blogPage.eyebrow} onChange={(value) => setPath(["copy", "blogPage", "eyebrow"], value)} />
          <Field label="Blog page title" value={draft.copy.blogPage.title} onChange={(value) => setPath(["copy", "blogPage", "title"], value)} />
          <Field label="Blog page description" value={draft.copy.blogPage.description} onChange={(value) => setPath(["copy", "blogPage", "description"], value)} multiline />
        </div></section>
        <section className="admin-card"><div className="admin-card-heading"><div><p className="eyebrow">Identity</p><h2>Profile & homepage</h2></div></div><div className="editor-fields">
          <Field label="Name" value={draft.profile.name} onChange={(value) => setPath(["profile", "name"], value)} />
          <Field label="Hero greeting" value={draft.profile.greeting} onChange={(value) => setPath(["profile", "greeting"], value)} />
          <Field label="Professional title" value={draft.profile.role} onChange={(value) => setPath(["profile", "role"], value)} />
          <Field label="Location" value={draft.profile.location} onChange={(value) => setPath(["profile", "location"], value)} />
          <Field label="Email" value={draft.profile.email} onChange={(value) => setPath(["profile", "email"], value)} type="email" />
          <Field label="Availability label" value={draft.profile.availability} onChange={(value) => setPath(["profile", "availability"], value)} />
          <Field label="Portrait image URL" value={draft.profile.portrait} onChange={(value) => setPath(["profile", "portrait"], value)} />
          <Field label="Hero introduction" value={draft.profile.intro} onChange={(value) => setPath(["profile", "intro"], value)} multiline />
          <Field label="About heading" value={draft.profile.aboutTitle} onChange={(value) => setPath(["profile", "aboutTitle"], value)} />
          <Field label="About" value={draft.profile.about} onChange={(value) => setPath(["profile", "about"], value)} multiline />
          <Field label="About — second paragraph" value={draft.profile.aboutExtra} onChange={(value) => setPath(["profile", "aboutExtra"], value)} multiline />
          <Field label="Skills (comma separated)" value={draft.profile.skills.join(", ")} onChange={(value) => setPath(["profile", "skills"], value.split(",").map((item) => item.trim()).filter(Boolean))} />
        </div></section>
        <section className="admin-card"><div className="admin-card-heading"><div><p className="eyebrow">Homepage numbers</p><h2>Stats</h2></div></div>{draft.profile.stats.map((stat, index) => <div className="inline-fields" key={index}><Field label="Value" value={stat.value} onChange={(value) => setPath(["profile", "stats"], draft.profile.stats.map((item, i) => i === index ? { ...item, value } : item))} /><Field label="Label" value={stat.label} onChange={(value) => setPath(["profile", "stats"], draft.profile.stats.map((item, i) => i === index ? { ...item, label: value } : item))} /></div>)}</section>
      </div>}

      {tab === "content" && <div className="admin-stack">
        <CollectionEditor name="services" value={draft.services} onChange={(value) => setPath(["services"], value)} />
        <CollectionEditor name="projects" value={draft.projects} websites={draft.websites || []} onChange={(value) => {
          setPath(["projects"], value);
          setPath(["layout", "homepageProjectIds"], (draft.layout.homepageProjectIds || []).filter((id) => value.some((item) => item.id === id)));
        }} />
        <CollectionEditor name="posts" value={draft.posts} websites={draft.websites || []} onChange={(value) => {
          setPath(["posts"], value);
          setPath(["layout", "homepagePostIds"], (draft.layout.homepagePostIds || []).filter((id) => value.some((item) => item.id === id)));
        }} />
        <section className="admin-card"><div className="admin-card-heading"><div><p className="eyebrow">Contact section</p><h2>Get in touch</h2></div></div><div className="editor-fields"><Field label="Heading" value={draft.contact.title} onChange={(value) => setPath(["contact", "title"], value)} /><Field label="Description" value={draft.contact.description} onChange={(value) => setPath(["contact", "description"], value)} multiline /></div>
          <h3 className="subheading">Social links</h3>{draft.contact.socialLinks.map((item, index) => <div className="inline-fields social-link-editor" key={index}><Field label="Label" value={item.label} onChange={(value) => setPath(["contact", "socialLinks"], draft.contact.socialLinks.map((link, i) => i === index ? { ...link, label: value } : link))} /><Field label="URL" value={item.href} onChange={(value) => setPath(["contact", "socialLinks"], draft.contact.socialLinks.map((link, i) => i === index ? { ...link, href: value } : link))} /><button className="remove-button" onClick={() => setPath(["contact", "socialLinks"], draft.contact.socialLinks.filter((_, i) => i !== index))}>Remove</button></div>)}
          <button className="button button-outline admin-add-social-link" onClick={() => setPath(["contact", "socialLinks"], [...draft.contact.socialLinks, { label: "New link", href: "https://" }])}>+ Add social link</button>
        </section>
      </div>}

      {tab === "websites" && <div className="admin-stack"><WebsiteManager websites={draft.websites || []} onChange={(value) => setPath(["websites"], value)} onRemove={removeWebsite} /></div>}

      {tab === "layout" && <div className="admin-stack">
        <section className="admin-card"><div className="admin-card-heading"><div><p className="eyebrow">Brand styling</p><h2>Theme</h2></div></div><div className="inline-fields">
          <Field label="Accent color" value={draft.theme.accent} onChange={(value) => setPath(["theme", "accent"], value)} type="color" />
          <Field label="Accent hover color" value={draft.theme.accentHover} onChange={(value) => setPath(["theme", "accentHover"], value)} type="color" />
        </div><label className="admin-field"><span>Default appearance</span><select value={draft.theme.defaultMode} onChange={(event) => setPath(["theme", "defaultMode"], event.target.value)}><option value="light">Light</option><option value="dark">Dark</option><option value="system">Follow device</option></select></label></section>
        <section className="admin-card"><div className="admin-card-heading"><div><p className="eyebrow">Site chrome</p><h2>Navigation & layout</h2></div></div>
          <Toggle label="Show navigation bar" checked={draft.layout.showNavbar} onChange={(value) => setPath(["layout", "showNavbar"], value)} />
          <Toggle label="Show Sidebar" checked={draft.layout.showSidebar} onChange={(value) => setPath(["layout", "showSidebar"], value)} />
          <Toggle label="Show footer" checked={draft.layout.showFooter} onChange={(value) => setPath(["layout", "showFooter"], value)} />
          <label className="admin-field"><span>Sidebar position</span><select value={draft.layout.sidebarPosition} onChange={(event) => setPath(["layout", "sidebarPosition"], event.target.value)}><option value="right">Right</option><option value="left">Left</option></select></label>
          <div className="inline-fields"><Field label="Navbar call-to-action" value={draft.layout.navbarCta} onChange={(value) => setPath(["layout", "navbarCta"], value)} /><Field label="Call-to-action link" value={draft.layout.navbarCtaHref} onChange={(value) => setPath(["layout", "navbarCtaHref"], value)} /></div>
          <Field label="Sidebar heading" value={draft.layout.sidebarTitle} onChange={(value) => setPath(["layout", "sidebarTitle"], value)} />
          <h3 className="subheading">Visible homepage sections</h3><div className="toggle-grid">{Object.entries(draft.layout.sections).map(([key, value]) => <Toggle key={key} label={key === "work" ? "Work" : key[0].toUpperCase() + key.slice(1)} checked={value} onChange={(next) => setPath(["layout", "sections", key], next)} />)}</div>
          <h3 className="subheading">Homepage section order</h3><div className="managed-order-list">{sectionOrder.map((key, index) => <div className="managed-order-item" key={key}><strong>{key === "work" ? "Work" : key[0].toUpperCase() + key.slice(1)}</strong><div className="managed-link-actions"><button type="button" className="remove-button" aria-label={`Move ${key} up`} disabled={index === 0} onClick={() => moveSection(index, -1)}>↑</button><button type="button" className="remove-button" aria-label={`Move ${key} down`} disabled={index === sectionOrder.length - 1} onClick={() => moveSection(index, 1)}>↓</button></div></div>)}</div>
        </section>
        <HomepageSelectionEditor title="Featured projects" items={draft.projects} selectedIds={draft.layout.homepageProjectIds} onChange={(value) => setPath(["layout", "homepageProjectIds"], value)} />
        <HomepageSelectionEditor title="Featured articles" items={draft.posts} selectedIds={draft.layout.homepagePostIds} onChange={(value) => setPath(["layout", "homepagePostIds"], value)} />
        <LinkListEditor title="Navbar items" links={nav} onChange={(value) => setPath(["navigation"], value)} />
        <LinkListEditor title="Sidebar items" links={draft.layout.sidebarLinks || []} onChange={(value) => setPath(["layout", "sidebarLinks"], value)} />
        <section className="admin-card"><div className="admin-card-heading"><div><p className="eyebrow">Bottom of every page</p><h2>Footer</h2></div></div><div className="editor-fields"><Field label="Copyright text" value={draft.layout.footerText} onChange={(value) => setPath(["layout", "footerText"], value)} /><Field label="Footer note" value={draft.layout.footerNote} onChange={(value) => setPath(["layout", "footerNote"], value)} /></div></section>
        <LinkListEditor title="Footer navigation" links={draft.layout.footerLinks || []} onChange={(value) => setPath(["layout", "footerLinks"], value)} />
      </div>}
    </main>
  </div>;
}

export default Admin;
