import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

function safeRedirect(value, fallback = "/") {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : fallback;
}

function AuthLayout({ site, dark, toggle, children }) {
  return <main className="auth-page" style={{ "--accent": site.theme.accent, "--accent-hover": site.theme.accentHover }}>
    <div className="auth-topbar"><Link className="brand" to="/"><span>Tan</span><b>ay</b></Link><button className="icon-button" onClick={toggle} aria-label={`Switch to ${dark ? "light" : "dark"} theme`}>{dark ? "☼" : "◐"}</button></div>
    <div className="auth-panel">{children}</div>
    <p className="auth-footer">© {new Date().getFullYear()} {site.profile.name} · Full-Stack Developer</p>
  </main>;
}

function AuthForm({ api, site, dark, toggle, mode, adminRedirect = false, onLogin }) {
  const location = useLocation();
  const navigate = useNavigate();
  const next = safeRedirect(new URLSearchParams(location.search).get("next"), adminRedirect ? "/admin" : "/");
  const [values, setValues] = useState({ name: "", email: "", password: "", rememberMe: false });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const update = (key, value) => setValues((current) => ({ ...current, [key]: value }));
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    const endpoint = mode === "register" ? "/api/auth/register" : "/api/auth/login";
    try {
      const result = await api(endpoint, {
        method: "POST",
        body: JSON.stringify(mode === "register"
          ? { name: values.name, email: values.email, password: values.password }
          : { email: values.email, password: values.password, rememberMe: values.rememberMe })
      });
      if (mode === "register") setMessage(result.message);
      else if (onLogin) await onLogin();
      else navigate(next, { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const title = mode === "register" ? "Create your account" : adminRedirect ? "Administrator sign in" : "Welcome back";
  const intro = mode === "register"
    ? "Register to unlock full project case studies and developer articles."
    : adminRedirect
      ? "Sign in with the administrator account to manage your portfolio, projects, and articles."
      : "Sign in to continue to members-only case studies and articles.";

  return <AuthLayout site={site} dark={dark} toggle={toggle}>
    <Link className="back-link" to="/">← Back to portfolio</Link>
    <p className="eyebrow">Tanay · Full-Stack Developer</p>
    <h1>{title}</h1>
    <p className="auth-description">{intro}</p>
    {message ? <div className="auth-message" role="status"><span>✓</span><p>{message}</p>
      {mode === "register" && <Link to={`/login?next=${encodeURIComponent(next)}`}>Sign in</Link>}
    </div> : <form className="auth-form" onSubmit={submit}>
      {mode === "register" && <label className="auth-field"><span>Your name</span><input autoComplete="name" required maxLength={100} value={values.name} onChange={(event) => update("name", event.target.value)} /></label>}
      <label className="auth-field"><span>Email address</span><input type="email" autoComplete="email" required maxLength={254} value={values.email} onChange={(event) => update("email", event.target.value)} /></label>
      <label className="auth-field"><span>Password</span><div className="auth-password">
        <input type={showPassword ? "text" : "password"} autoComplete={mode === "register" ? "new-password" : "current-password"} required minLength={mode === "register" ? 12 : 1} maxLength={128} value={values.password} onChange={(event) => update("password", event.target.value)} />
        <button type="button" className="password-visibility" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {showPassword
              ? <><path d="M3 3l18 18" /><path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" /><path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c5.2 0 9 5 9 7a9.8 9.8 0 0 1-2.2 3.2" /><path d="M6.2 6.2C3.9 7.7 3 10.3 3 12c0 2 3.8 7 9 7 1.1 0 2.1-.2 3-.6" /></>
              : <><path d="M2.5 12s3.2-6 9.5-6 9.5 6 9.5 6-3.2 6-9.5 6-9.5-6-9.5-6Z" /><circle cx="12" cy="12" r="2.5" /></>}
          </svg>
        </button>
      </div>{mode === "register" && <small>Use at least 12 characters.</small>}</label>
      {mode === "login" && <div className="auth-options"><label className="remember-option"><input type="checkbox" checked={values.rememberMe} onChange={(event) => update("rememberMe", event.target.checked)} /><span>Remember me</span></label></div>}
      {error && <p className="auth-error" role="alert">{error}</p>}
      <button className="button auth-submit" disabled={busy}>{busy ? "Please wait…" : mode === "register" ? "Create account" : adminRedirect ? "Open admin panel" : "Sign in"}</button>
      {mode === "login" && !adminRedirect && <>
        <p className="auth-switch">New here? <Link to={`/register?next=${encodeURIComponent(next)}`}>Create an account</Link></p>
        <p className="auth-switch auth-admin-switch">Administrator? <Link to="/admin">Admin sign in</Link></p>
      </>}
      {mode === "register" && <p className="auth-switch">Already have an account? <Link to={`/login?next=${encodeURIComponent(next)}`}>Sign in</Link></p>}
    </form>}
  </AuthLayout>;
}

export default function AuthPage({ api, site, dark, toggle, mode = "login", adminRedirect = false, onLogin }) {
  return <AuthForm api={api} site={site} dark={dark} toggle={toggle} mode={mode} adminRedirect={adminRedirect} onLogin={onLogin} />;
}
