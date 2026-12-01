import { useEffect, useState } from "react";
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

function AuthForm({ api, site, dark, toggle, mode, admin = false }) {
  const location = useLocation();
  const navigate = useNavigate();
  const next = safeRedirect(new URLSearchParams(location.search).get("next"), admin ? "/admin" : "/");
  const [values, setValues] = useState({ name: "", email: "", password: "", rememberMe: false });
  const [error, setError] = useState("");
  const [message, setMessage] = useState(() => new URLSearchParams(location.search).get("message") === "password-reset" ? "Password updated. Sign in with your new password." : "");
  const [busy, setBusy] = useState(false);

  const update = (key, value) => setValues((current) => ({ ...current, [key]: value }));
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    const endpoint = mode === "register" ? "/api/auth/register" : mode === "forgot" ? "/api/auth/forgot-password" : "/api/auth/login";
    try {
      const result = await api(endpoint, {
        method: "POST",
        body: JSON.stringify(mode === "register"
          ? { name: values.name, email: values.email, password: values.password }
          : mode === "forgot"
            ? { email: values.email }
            : { email: values.email, password: values.password, rememberMe: values.rememberMe })
      });
      if (mode === "register") setMessage(result.message);
      else if (mode === "forgot") setMessage(result.message);
      else navigate(next, { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const title = admin ? "Admin sign in" : mode === "register" ? "Create your account" : mode === "forgot" ? "Reset your password" : "Welcome back";
  const intro = mode === "register"
    ? "Register to unlock full project case studies and developer articles."
    : mode === "forgot"
      ? "Enter your account email and we’ll send a password reset link if it matches an active account."
      : admin
        ? "Sign in with the activated admin account to manage the portfolio."
        : "Sign in to continue to members-only case studies and articles.";

  return <AuthLayout site={site} dark={dark} toggle={toggle}>
    <Link className="back-link" to="/">← Back to portfolio</Link>
    <p className="eyebrow">Tanay · Full-Stack Developer</p>
    <h1>{title}</h1>
    <p className="auth-description">{intro}</p>
    {message ? <div className="auth-message" role="status"><span>✉</span><p>{message}</p>
      {mode === "forgot" && <Link to={`/login${location.search}`}>Back to sign in</Link>}
      {mode === "register" && <p className="auth-switch">Need another verification email? <Link to={`/resend-activation?email=${encodeURIComponent(values.email)}`}>Resend activation</Link></p>}
    </div> : <form className="auth-form" onSubmit={submit}>
      {mode === "register" && <label className="auth-field"><span>Your name</span><input autoComplete="name" required maxLength={100} value={values.name} onChange={(event) => update("name", event.target.value)} /></label>}
      <label className="auth-field"><span>Email address</span><input type="email" autoComplete="email" required maxLength={254} value={values.email} onChange={(event) => update("email", event.target.value)} /></label>
      {mode !== "forgot" && <label className="auth-field"><span>Password</span><input type="password" autoComplete={mode === "register" ? "new-password" : "current-password"} required minLength={mode === "register" ? 12 : 1} maxLength={128} value={values.password} onChange={(event) => update("password", event.target.value)} />{mode === "register" && <small>Use at least 12 characters.</small>}</label>}
      {mode === "login" && <div className="auth-options"><label className="remember-option"><input type="checkbox" checked={values.rememberMe} onChange={(event) => update("rememberMe", event.target.checked)} /><span>Remember me</span></label><Link to={`/forgot-password?next=${encodeURIComponent(next)}`}>Forgot password?</Link></div>}
      {error && <p className="auth-error" role="alert">{error}{error.includes("Activate your account") && <> <Link to={`/resend-activation?email=${encodeURIComponent(values.email)}`}>Resend activation email</Link></>}</p>}
      <button className="button auth-submit" disabled={busy}>{busy ? "Please wait…" : mode === "register" ? "Create account" : mode === "forgot" ? "Send reset link" : "Sign in"}</button>
      {mode === "login" && !admin && <p className="auth-switch">New here? <Link to={`/register?next=${encodeURIComponent(next)}`}>Create an account</Link></p>}
      {mode === "register" && <p className="auth-switch">Already have an account? <Link to={`/login?next=${encodeURIComponent(next)}`}>Sign in</Link></p>}
      {admin && <p className="auth-switch"><Link to="/">Return to portfolio</Link></p>}
    </form>}
  </AuthLayout>;
}

function ActivationPage({ api, site, dark, toggle }) {
  const location = useLocation();
  const [status, setStatus] = useState({ loading: true, message: "", error: "" });

  useEffect(() => {
    const token = new URLSearchParams(location.search).get("token");
    if (!token) {
      setStatus({ loading: false, message: "", error: "This activation link is missing its token. Request another email from the sign-in page." });
      return;
    }
    let active = true;
    api("/api/auth/activate", { method: "POST", body: JSON.stringify({ token }) })
      .then((result) => { if (active) setStatus({ loading: false, message: result.message, error: "" }); })
      .catch((error) => { if (active) setStatus({ loading: false, message: "", error: error.message }); });
    return () => { active = false; };
  }, [api, location.search]);

  return <AuthLayout site={site} dark={dark} toggle={toggle}>
    <p className="eyebrow">Email verification</p><h1>{status.loading ? "Activating your account…" : status.error ? "Activation needed" : "Email verified"}</h1>
    {status.loading && <p className="auth-description">Please wait while we verify your activation link.</p>}
    {status.message && <div className="auth-message" role="status"><span>✓</span><p>{status.message}</p><Link to="/login">Sign in</Link></div>}
    {status.error && <p className="auth-error" role="alert">{status.error} <Link to="/resend-activation">Resend activation email</Link></p>}
  </AuthLayout>;
}

function ResetPasswordPage({ api, site, dark, toggle }) {
  const location = useLocation();
  const navigate = useNavigate();
  const token = new URLSearchParams(location.search).get("token") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (password !== confirm) return setError("The passwords do not match.");
    setBusy(true);
    try {
      await api("/api/auth/reset-password", { method: "POST", body: JSON.stringify({ token, password }) });
      navigate("/login?message=password-reset", { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return <AuthLayout site={site} dark={dark} toggle={toggle}>
    <Link className="back-link" to="/login">← Back to sign in</Link><p className="eyebrow">Account security</p><h1>Choose a new password</h1>
    <p className="auth-description">Reset links expire after one hour and can only be used once.</p>
    <form className="auth-form" onSubmit={submit}>
      <label className="auth-field"><span>New password</span><input type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} /><small>Use at least 12 characters.</small></label>
      <label className="auth-field"><span>Confirm new password</span><input type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={confirm} onChange={(event) => setConfirm(event.target.value)} /></label>
      {error && <p className="auth-error" role="alert">{error}</p>}
      <button className="button auth-submit" disabled={busy || !token}>{busy ? "Updating…" : "Update password"}</button>
    </form>
  </AuthLayout>;
}

function ResendActivationPage({ api, site, dark, toggle }) {
  const location = useLocation();
  const [email, setEmail] = useState(new URLSearchParams(location.search).get("email") || "");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await api("/api/auth/resend-activation", { method: "POST", body: JSON.stringify({ email }) });
      setMessage(result.message);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return <AuthLayout site={site} dark={dark} toggle={toggle}>
    <Link className="back-link" to="/login">← Back to sign in</Link><p className="eyebrow">Email verification</p><h1>Resend activation</h1>
    <p className="auth-description">Enter the email you registered with and we’ll send a fresh activation link if it has a pending account.</p>
    <form className="auth-form" onSubmit={submit}>
      <label className="auth-field"><span>Email address</span><input type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} /></label>
      {message && <p className="auth-message" role="status">{message}</p>}
      {error && <p className="auth-error" role="alert">{error}</p>}
      <button className="button auth-submit" disabled={busy}>{busy ? "Sending…" : "Send activation link"}</button>
    </form>
  </AuthLayout>;
}

export default function AuthPage({ api, site, dark, toggle, mode = "login", admin = false }) {
  if (mode === "activate") return <ActivationPage api={api} site={site} dark={dark} toggle={toggle} />;
  if (mode === "reset-password") return <ResetPasswordPage api={api} site={site} dark={dark} toggle={toggle} />;
  if (mode === "resend-activation") return <ResendActivationPage api={api} site={site} dark={dark} toggle={toggle} />;
  return <AuthForm api={api} site={site} dark={dark} toggle={toggle} mode={mode} admin={admin} />;
}
