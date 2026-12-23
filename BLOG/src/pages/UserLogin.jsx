import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api, clearAdminAuth } from "../lib/auth";
import GoogleSignIn from "../component/GoogleSignIn";

function UserLogin() {
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const location = useLocation();
  const recoveryMessage = location.state?.recoveryMessage;

  async function handleGoogleCredential(credential) {\n    setError("");\n    try {\n      const response = await api.post("/auth/google", { credential });\n      clearAdminAuth();\n      localStorage.setItem("userToken", response.data.token);\n      localStorage.setItem("userData", JSON.stringify(response.data.user));\n      navigate("/home", { replace: true });\n    } catch (requestError) { setError(requestError.response?.data?.message || "Google sign-in failed."); }\n  }\n\n  function handleChange(event) {
    setFormData((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    try {
      const response = await api.post("/auth/login", formData);
      clearAdminAuth();
      localStorage.setItem("userToken", response.data.token);
      localStorage.setItem("userData", JSON.stringify(response.data.user));
      navigate(location.state?.from || "/home", { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Login failed");
    }
  }

  return (
    <main className="admin-auth">
      <h1>User Login</h1>
      {recoveryMessage ? <p className="auth-success" role="status">{recoveryMessage}</p> : null}
      <GoogleSignIn onCredential={handleGoogleCredential} onError={setError} />\n      <div className="auth-divider"><span>or continue with email</span></div>\n      <form onSubmit={handleSubmit}>
        <label htmlFor="email">Email</label>
        <input
          id="email"
          name="email"
          type="email"
          required
          value={formData.email}
          onChange={handleChange}
        />
        <label htmlFor="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          required
          value={formData.password}
          onChange={handleChange}
        />
        {error ? <p role="alert">{error}</p> : null}
        <button type="submit">Login</button>
      </form>
      <p className="auth-forgot"><Link to="/forgot-password">Forgot password?</Link></p>
      <p>
        New user? <Link to="/signup">Create an account</Link>
      </p>
    </main>
  );
}

export default UserLogin;
