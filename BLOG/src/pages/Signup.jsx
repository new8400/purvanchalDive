import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../lib/auth";
import GoogleSignIn from "../component/GoogleSignIn";

function Signup() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
  });
  const [error, setError] = useState("");
  const navigate = useNavigate();

  async function handleGoogleCredential(credential) {
    setError("");
    try {
      const response = await api.post("/auth/google", { credential });
      localStorage.setItem("userToken", response.data.token);
      localStorage.setItem("userData", JSON.stringify(response.data.user));
      navigate("/home", { replace: true });
    } catch (requestError) { setError(requestError.response?.data?.message || "Google sign-up failed."); }
  }

  function handleChange(event) {
    setFormData((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    try {
      await api.post("/auth/signup", formData);
      navigate("/login");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Signup failed");
    }
  }

  return (
    <main className="admin-auth">
      <h1>Create Account</h1>
      <GoogleSignIn onCredential={handleGoogleCredential} onError={setError} />
      <div className="auth-divider"><span>or create account with email</span></div>
      <form onSubmit={handleSubmit}>
        <label htmlFor="name">Name</label>
        <input
          id="name"
          name="name"
          required
          value={formData.name}
          onChange={handleChange}
        />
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
          minLength="6"
          required
          value={formData.password}
          onChange={handleChange}
        />
        {error ? <p role="alert">{error}</p> : null}
        <button type="submit">Sign Up</button>
      </form>
      <p>
        Already registered? <Link to="/login">Login</Link>
      </p>
    </main>
  );
}

export default Signup;
