import { memo, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  clearUserAuth,
  isAdminAuthenticated,
  isUserAuthenticated,
} from "../lib/auth";
import newsHeaderLogo from "../pages/Purvanchal Dive News Header.png";
import darkNewsHeaderLogo from "../pages/Purvanchal Dive News Header Dark.png";

function Header() {
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState(
    () => (localStorage.getItem("siteTheme") === "dark" ? "dark" : "light"),
  );
  const isUser = isUserAuthenticated();
  const isAdmin = isAdminAuthenticated();

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("siteTheme", theme);
  }, [theme]);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  function logoutUser() {
    clearUserAuth();
    setMenuOpen(false);
    navigate("/home");
  }

  return (
    <header className="header">
      <div className="header-inner">
        <Link className="brand-link" to="/home" aria-label="Purvanchal Dive home">
          <img
            className="brand-logo"
            src={theme === "dark" ? darkNewsHeaderLogo : newsHeaderLogo}
            alt="Purvanchal Dive"
          />
        </Link>

        <div className="header-edition" aria-label="Publication description">
          <span className="edition-kicker">{new Intl.DateTimeFormat("hi-IN", { weekday:"long", day:"numeric", month:"long", year:"numeric", timeZone:"Asia/Kolkata" }).format(new Date())}</span>
          <span className="edition-name">THE PURVANCHAL EDITION</span>
        </div>

        <nav className="nav" aria-label="Main navigation">
          <button className="pd-theme-toggle" type="button" aria-label="Toggle color theme" onClick={() => setTheme(t => t === "dark" ? "light" : "dark")}>{theme === "dark" ? "☀" : "☾"}</button>
          <Link className="pd-profile-link" to={isUser ? "/profile" : "/login"}>Profile</Link>
          <div className="user-menu">
            <button
              type="button"
              className="user-menu-button"
              aria-label="Open account and appearance menu"
              aria-expanded={menuOpen}
              aria-controls="account-menu"
              onClick={() => setMenuOpen((current) => !current)}
            >
              <span aria-hidden="true">☰</span>
            </button>

            {menuOpen ? (
              <div className="user-menu-panel" id="account-menu">
                <div className="menu-heading">Your experience</div>
                <button
                  type="button"
                  aria-pressed={theme === "light"}
                  onClick={() => setTheme("light")}
                >
                  ☀ Light appearance
                </button>
                <button
                  type="button"
                  aria-pressed={theme === "dark"}
                  onClick={() => setTheme("dark")}
                >
                  ☾ Dark appearance
                </button>
                <div className="menu-divider" />
                {isUser ? (
                  <>
                    <button type="button" onClick={logoutUser}>Sign out</button>
                  </>
                ) : (
                  <>
                    <Link to="/login">Reader sign in</Link>
                    <Link to="/signup">Create account</Link>
                  </>
                )}
                {isAdmin ? <Link to="/admin">Admin dashboard</Link> : null}
                {!isAdmin ? <Link to="/admin/login">Admin access</Link> : null}
              </div>
            ) : null}
          </div>
        </nav>
      </div>
      <div className="header-rule">
        <span>LOCAL NEWS</span>
        <span>COMMUNITY</span>
        <span>GROUND REPORTS</span>
        <span>THE STORIES THAT MATTER</span>
      </div>
    </header>
  );
}

export default memo(Header);
