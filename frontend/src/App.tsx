import { useEffect, useState, type FormEvent } from "react";
import "./App.css";
import {
  getCurrentUser,
  hasToken,
  login,
  logout,
  type CurrentUser,
} from "./api";
import { CoordinatorDashboard } from "./CoordinatorDashboard";
import { StudentDashboard } from "./StudentDashboard";

function App() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [error, setError] = useState("");
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(() =>
    hasToken(),
  );

  useEffect(() => {
    if (!hasToken()) return;

    let active = true;

    getCurrentUser()
      .then((currentUser) => {
        if (active) setUser(currentUser);
      })
      .catch(() => {
        void logout();
      })
      .finally(() => {
        if (active) setIsCheckingSession(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSigningIn(true);

    try {
      const currentUser = await login(username, password);
      setUser(currentUser);
      setPassword("");
    } catch (loginError) {
      setError(
        loginError instanceof Error
          ? loginError.message
          : "Login failed. Please try again.",
      );
    } finally {
      setIsSigningIn(false);
    }
  }

  async function handleLogout() {
    await logout().catch(() => undefined);
    setUser(null);
    setPassword("");
    setError("");
  }

  if (isCheckingSession) {
    return (
      <main className="app-shell">
        <p>Checking your session…</p>
      </main>
    );
  }

  if (user) {
    return (
      <main className="app-shell">
        <header className="app-header">
          <div>
            <p className="eyebrow">Campus Career Portal</p>
            <strong>Placement portal</strong>
          </div>
          <button
            className="secondary-button"
            onClick={() => void handleLogout()}
          >
            Log out
          </button>
        </header>

        {user.role === "student" ? (
          <StudentDashboard user={user} />
        ) : user.role === "coordinator" ? (
          <CoordinatorDashboard />
        ) : (
          <section className="welcome-card">
            <p className="eyebrow">No role assigned</p>
            <h1>Welcome, {user.username}</h1>
            <p className="next-step">
              Ask an administrator to assign a portal role.
            </p>
          </section>
        )}
      </main>
    );
  }

  return (
    <main className="app-shell login-layout">
      <section className="login-card">
        <p className="eyebrow">Campus Career Portal</p>
        <h1>Welcome back</h1>
        <p className="intro">
          Sign in to view placement drives and application updates.
        </p>

        <form onSubmit={handleLogin}>
          <label htmlFor="username">Username</label>
          <input
            id="username"
            autoComplete="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            required
          />

          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />

          {error && (
            <p className="error-message" role="alert">
              {error}
            </p>
          )}

          <button className="primary-button" disabled={isSigningIn}>
            {isSigningIn ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </section>
    </main>
  );
}

export default App;