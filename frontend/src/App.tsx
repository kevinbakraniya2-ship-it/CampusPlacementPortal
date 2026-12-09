import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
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

const CHAIN_BASE_LEN = 236;
const LINK_COUNT = 16;
const PROXIMITY_RADIUS = 220;
const PULL_TRIGGER_PX = 82;
const MAX_PULL_PX = 136;

type ChainRenderState = {
  x: number;
  y: number;
  lagX: number;
};

function App() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [error, setError] = useState("");
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(() =>
    hasToken(),
  );

  const [showLogin, setShowLogin] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isNear, setIsNear] = useState(false);
  const [chainPos, setChainPos] = useState<ChainRenderState>({
    x: 0,
    y: 0,
    lagX: 0,
  });

  const chainRigRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const triggeredRef = useRef(false);
  const targetRef = useRef({ x: 0, y: 0 });
  const physicsRef = useRef({ x: 0, y: 0, vx: 0, vy: 0 });
  const isDraggingRef = useRef(false);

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

  useEffect(() => {
    if (showLogin || user || isCheckingSession) return;

    let rafId = 0;

    function tick() {
      const p = physicsRef.current;
      const t = targetRef.current;

      const stiffness = isDraggingRef.current ? 0.28 : 0.14;
      const damping = isDraggingRef.current ? 0.72 : 0.8;

      p.vx = (p.vx + (t.x - p.x) * stiffness) * damping;
      p.vy = (p.vy + (t.y - p.y) * stiffness) * damping;
      p.x += p.vx;
      p.y += p.vy;

      const lagX = Math.max(-28, Math.min(28, -p.vx * 1.45));
      setChainPos({ x: p.x, y: p.y, lagX });
      rafId = window.requestAnimationFrame(tick);
    }

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [showLogin, user, isCheckingSession]);

  function openLoginWithAnimation() {
    if (triggeredRef.current) return;
    triggeredRef.current = true;
    isDraggingRef.current = false;
    setIsDragging(false);
    setIsNear(false);
    targetRef.current = { x: 0, y: MAX_PULL_PX };
    setIsTransitioning(true);

    window.setTimeout(() => {
      setShowLogin(true);
      setIsTransitioning(false);
      targetRef.current = { x: 0, y: 0 };
      physicsRef.current = { x: 0, y: 0, vx: 0, vy: 0 };
      triggeredRef.current = false;
    }, 440);
  }

  function handleLandingPointerMove(event: PointerEvent<HTMLElement>) {
    if (isDraggingRef.current) return;
    const rig = chainRigRef.current;
    if (!rig) return;

    const rect = rig.getBoundingClientRect();
    const restX = rect.left + rect.width / 2;
    const restY = rect.top + 20 + CHAIN_BASE_LEN;

    const dx = event.clientX - restX;
    const dy = event.clientY - restY;
    const distance = Math.hypot(dx, dy);

    if (distance < PROXIMITY_RADIUS) {
      setIsNear(true);
      const strength = 1 - distance / PROXIMITY_RADIUS;
      targetRef.current = {
        x: Math.max(-44, Math.min(44, dx * (0.28 + strength * 0.16))),
        y: Math.max(-18, Math.min(28, dy * 0.18)),
      };
    } else {
      setIsNear(false);
      targetRef.current = { x: 0, y: 0 };
    }
  }

  function handlePointerDown(event: PointerEvent<HTMLButtonElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStartRef.current = { x: event.clientX, y: event.clientY };
    isDraggingRef.current = true;
    setIsDragging(true);
    setIsNear(true);
  }

  function handlePointerMove(event: PointerEvent<HTMLButtonElement>) {
    if (!isDraggingRef.current || !dragStartRef.current) return;

    const dx = event.clientX - dragStartRef.current.x;
    const dy = Math.max(0, event.clientY - dragStartRef.current.y);
    const pulledY = Math.min(MAX_PULL_PX, dy * 0.86);
    const pulledX = Math.max(-56, Math.min(56, dx * 0.55));

    targetRef.current = { x: pulledX, y: pulledY };

    if (pulledY >= MAX_PULL_PX - 6) {
      openLoginWithAnimation();
    }
  }

  function handlePointerUp(event: PointerEvent<HTMLButtonElement>) {
    if (!isDraggingRef.current) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (targetRef.current.y >= PULL_TRIGGER_PX) {
      openLoginWithAnimation();
    } else {
      isDraggingRef.current = false;
      setIsDragging(false);
      targetRef.current = { x: 0, y: 0 };
    }
    dragStartRef.current = null;
  }

  function handleChainKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openLoginWithAnimation();
    }
  }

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
    setShowLogin(false);
  }

  if (isCheckingSession) {
    return (
      <main className="app-shell login-layout">
        <p className="session-status">Checking your session…</p>
      </main>
    );
  }

  if (user) {
    return (
      <main className="app-shell">
        <header className="app-header">
          <div>
            <p className="eyebrow">Campus Placement Portal</p>
            <strong>Placement workspace</strong>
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

  if (!showLogin) {
    const endX = chainPos.x;
    const endY = CHAIN_BASE_LEN + chainPos.y;
    const ctrlX = endX * 0.34 + chainPos.lagX;
    const ctrlY = endY * 0.52;
    const pullRatio = Math.min(1, Math.max(0, chainPos.y) / PULL_TRIGGER_PX);
    const isReadyToOpen = isDragging && chainPos.y >= PULL_TRIGGER_PX;

    const endTangentDeg =
      (Math.atan2(endX - ctrlX, endY - ctrlY) * 180) / Math.PI;

    return (
      <main
        className={`landing-shell ${isTransitioning ? "landing-exit" : ""}`}
        onPointerMove={handleLandingPointerMove}
        onPointerLeave={() => {
          if (!isDraggingRef.current) {
            setIsNear(false);
            targetRef.current = { x: 0, y: 0 };
          }
        }}
      >
        <div className="landing-bg-art" aria-hidden="true">
          <div className="bg-grid" />
          <div className="bg-orb bg-orb-teal" />
          <div className="bg-orb bg-orb-grey" />
          <div className="bg-ring bg-ring-one" />
          <div className="bg-ring bg-ring-two" />
        </div>

        <div
          ref={chainRigRef}
          className={`pull-chain-rig ${isNear ? "is-near" : ""} ${isDragging ? "is-dragging" : ""} ${isReadyToOpen ? "is-ready" : ""}`}
        >
          <div className="chain-ceiling-anchor" aria-hidden="true">
            <span className="anchor-pin" />
          </div>

          <svg
            className="chain-svg"
            width="140"
            height={Math.max(CHAIN_BASE_LEN, endY + 12)}
            viewBox={`-70 0 140 ${Math.max(CHAIN_BASE_LEN, endY + 12)}`}
            aria-hidden="true"
          >
            {Array.from({ length: LINK_COUNT }).map((_, index) => {
              const t = (index + 0.5) / LINK_COUNT;
              const inv = 1 - t;
              const lx = 2 * inv * t * ctrlX + t * t * endX;
              const ly = 2 * inv * t * ctrlY + t * t * endY;
              const dxdt = 2 * inv * ctrlX + 2 * t * (endX - ctrlX);
              const dydt = 2 * inv * ctrlY + 2 * t * (endY - ctrlY);
              const angle = -(Math.atan2(dxdt, dydt) * 180) / Math.PI;
              const isFront = index % 2 === 0;

              return (
                <g
                  key={index}
                  transform={`translate(${lx.toFixed(2)}, ${ly.toFixed(2)}) rotate(${angle.toFixed(2)})`}
                >
                  {isFront ? (
                    <rect
                      x="-5"
                      y="-8"
                      width="10"
                      height="16"
                      rx="5"
                      className="svg-link-outer"
                    />
                  ) : (
                    <rect
                      x="-2.2"
                      y="-7.5"
                      width="4.4"
                      height="15"
                      rx="2.2"
                      className="svg-link-inner"
                    />
                  )}
                </g>
              );
            })}
          </svg>

          <button
            type="button"
            className="chain-handle"
            aria-label="Pull chain down to open login"
            style={{
              top: `${20 + endY - 4}px`,
              transform: `translateX(${endX.toFixed(2)}px) rotate(${(-endTangentDeg * 0.45).toFixed(2)}deg)`,
            }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onKeyDown={handleChainKeyDown}
          >
            <span className="handle-connector" aria-hidden="true" />
            <span className="handle-outer-ring">
              <span className="handle-inner-ring">
                <span className="handle-core-dot" />
              </span>
            </span>
            <span className="chain-tooltip">
              {isReadyToOpen
                ? "Release to sign in"
                : isDragging
                  ? `Pull down (${Math.round(pullRatio * 100)}%)`
                  : "Pull chain to login"}
            </span>
          </button>
        </div>

        <section className="landing-center">
          <p className="landing-eyebrow">Academic &amp; Career Gateway</p>
          <h1 className="landing-title">Campus Placement Portal</h1>

          <div className="landing-details-box">
            <p className="details-lead">
              A unified workspace connecting students and placement coordinators
              from drive discovery to final offer — built for clarity,
              transparency, and speed.
            </p>

            <div className="details-grid">
              <div className="detail-item">
                <span className="detail-dot" aria-hidden="true" />
                <div>
                  <strong>For Students</strong>
                  <p>
                    Explore live placement drives, check server-side academic
                    eligibility instantly, and track every application stage
                    with complete status history.
                  </p>
                </div>
              </div>

              <div className="detail-item">
                <span className="detail-dot" aria-hidden="true" />
                <div>
                  <strong>For Coordinators</strong>
                  <p>
                    Create and manage drives, verify student profiles, filter
                    applicants across branches, update pipeline stages, and
                    export shortlisted rosters.
                  </p>
                </div>
              </div>
            </div>

            <div className="details-footer">
              <span>Role-based access</span>
              <span className="footer-sep" aria-hidden="true">
                •
              </span>
              <span>Real-time eligibility</span>
              <span className="footer-sep" aria-hidden="true">
                •
              </span>
              <span>Pull the chain on the right to sign in</span>
            </div>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell login-layout login-enter">
      <section className="login-card">
        <div className="login-card-top">
          <p className="eyebrow">Campus Placement Portal</p>
          <button
            type="button"
            className="text-link-button"
            onClick={() => {
              setShowLogin(false);
              setError("");
            }}
          >
            ← Overview
          </button>
        </div>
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
