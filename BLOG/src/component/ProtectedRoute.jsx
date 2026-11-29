import { Navigate, useLocation } from "react-router-dom";
import { isAdminAuthenticated, isUserAuthenticated } from "../lib/auth";

function ProtectedRoute({ children, requireAdmin = false }) {
  const location = useLocation();
  const hasAccess = requireAdmin
    ? isAdminAuthenticated()
    : isAdminAuthenticated() || isUserAuthenticated();

  if (!hasAccess) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return children;
}

export default ProtectedRoute;
