import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api, clearUserAuth } from "../lib/auth";

function AdminLogin() {
  const [credentials, setCredentials] = useState({
    email: "",
    password: "",
  });
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const location = useLocation();

  function handleChange(event) {
    setCredentials((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    try {
      const response = await api.post("/admin/login", credentials);
      clearUserAuth();
      localStorage.setItem("adminToken", response.data.token);
      localStorage.setItem("adminUser", JSON.stringify(response.data.admin));
      navigate(location.state?.from?.pathname || "/admin", { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Login failed");
    }
  }

  return (
    <main className="admin-auth">
      <h1>Admin Login</h1>
      <form onSubmit={handleSubmit}>
        <label htmlFor="email">Admin email</label>
        <input
          id="email"
          name="email"
          type="email"
          required
          value={credentials.username}
          onChange={handleChange}
        />
        <label htmlFor="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          required
          value={credentials.password}
          onChange={handleChange}
        />
        {error ? <p role="alert">{error}</p> : null}
        <button type="submit">Login</button>
      </form>
    </main>
  );
}

export default AdminLogin;
