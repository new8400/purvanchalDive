import { memo, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { clearUserAuth, isUserAuthenticated } from "../lib/auth";
import newsHeaderLogo from "../pages/Purvanchal Dive News Header.png";
import darkNewsHeaderLogo from "../pages/Purvanchal Dive News Header Dark.png";

const Header = () => {
  const navigate = useNavigate();
  const isUser = isUserAuthenticated();
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState(
    () => (localStorage.getItem("siteTheme") === "dark" ? "dark" : "light"),
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("siteTheme", theme);
  }, [theme]);

  function logoutUser() {
    clearUserAuth();
    setMenuOpen(false);
    navigate("/home");
  }

  return (
    <div className="header">
      <Link className="brand-link" to="/home" aria-label="Purvanchal Dive News home">
        <img
          className="brand-logo"
          src={theme === "dark" ? darkNewsHeaderLogo : newsHeaderLogo}
          alt="Purvanchal Dive News"
        />
      </Link>
      <nav className="nav-brand">purvanchal dive</nav>

      <nav className="nav">
        <Link to="/home">Home</Link>

        <div className="user-menu">
          <button
            type="button"
            className="user-menu-button"
            aria-label="User menu"
            onClick={() => setMenuOpen((current) => !current)}
          >
            👤
          </button>

          {menuOpen ? (
            <div className="user-menu-panel">
              <button
                type="button"
                aria-pressed={theme === "light"}
                onClick={() => setTheme("light")}
              >
                ☀️ Light mode
              </button>
              <button
                type="button"
                aria-pressed={theme === "dark"}
                onClick={() => setTheme("dark")}
              >
                🌙 Dark mode
              </button>
              {isUser ? (
                <>
                  <Link to="/addnews" onClick={() => setMenuOpen(false)}>
                    Add News
                  </Link>
                  <button type="button" onClick={logoutUser}>
                    Logout
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" onClick={() => setMenuOpen(false)}>
                    Login
                  </Link>
                  <Link to="/signup" onClick={() => setMenuOpen(false)}>
                    Sign Up
                  </Link>
                </>
              )}
            </div>
          ) : null}
        </div>
      </nav>
    </div>
  );
};

export default memo(Header);
