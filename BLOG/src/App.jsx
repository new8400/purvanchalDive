import { memo } from "react";
import Home from "./component/home";
import Trending from "./pages/Trending";
import Addnews from "./component/Addnews";
import Editnews from "./pages/Editnews";
import NewsDetails from "./pages/NewsDetails";
import NewsTagResults from "./pages/NewsTagResults";
import { Route, Routes, Navigate, Link, useLocation } from "react-router-dom";
import { isAdminAuthenticated, isUserAuthenticated } from "./lib/auth";
import Header from "./component/header";
import AdminLogin from "./pages/AdminLogin";
import AdminPanel from "./pages/AdminPanel";
import ProtectedRoute from "./component/ProtectedRoute";
import Signup from "./pages/Signup";
import UserLogin from "./pages/UserLogin";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Profile from "./pages/Profile";
const App = () => {
  const location = useLocation();
  const showHomeNav = !location.pathname.startsWith("/admin");
  return (
    <>
      <Header />
      <Routes>
        <Route path="/" element={<Navigate to="/home" replace />} />
        <Route path="/home" element={<Home />} />
        <Route path="/search" element={<Home searchView />} />
        <Route path="/trending" element={<Trending />} />
        <Route path="/tags/:tag" element={<NewsTagResults />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/login" element={<UserLogin />} />
        <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password/:token" element={<ResetPassword />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route
          path="/admin"
          element={
            <ProtectedRoute requireAdmin>
              <AdminPanel />
            </ProtectedRoute>
          }
        />
        <Route
          path="/addnews"
          element={
            <ProtectedRoute>
              <Addnews />
            </ProtectedRoute>
          }
        />
        <Route
          path="/edit/:id"
          element={
            <ProtectedRoute>
              <Editnews />
            </ProtectedRoute>
          }
        />
        <Route path="/news/:id" element={<NewsDetails />} />
      </Routes>
      {showHomeNav && (
        <nav className="mobile-bottom-nav" aria-label="Home page navigation">
          <Link className={`bottom-nav-item ${location.pathname === "/home" && !location.hash ? "active" : ""}`} to="/home"><span className="bottom-nav-icon" aria-hidden="true">⌂</span><span className="bottom-nav-label">Home</span></Link>
          <Link className={`bottom-nav-item ${location.pathname === "/search" ? "active" : ""}`} to="/search"><span className="bottom-nav-icon" aria-hidden="true">⌕</span><span className="bottom-nav-label">Search</span></Link>
          <Link className="bottom-nav-item bottom-nav-publish" to={isUserAuthenticated() || isAdminAuthenticated() ? "/addnews" : "/login"} aria-label="Publish news"><span className="publish-plus" aria-hidden="true">＋</span><span className="bottom-nav-label">Publish</span></Link>
          <Link className={`bottom-nav-item ${location.pathname === "/trending" ? "active" : ""}`} to="/trending"><span className="bottom-nav-icon" aria-hidden="true">↗</span><span className="bottom-nav-label">Trending</span></Link>
          <Link className={`bottom-nav-item ${location.pathname === "/profile" ? "active" : ""}`} to={isUserAuthenticated() ? "/profile" : "/login"}><span className="bottom-nav-icon" aria-hidden="true">☰</span><span className="bottom-nav-label">Profile</span></Link>
        </nav>
      )}
    </>
  );
};

export default memo(App);
