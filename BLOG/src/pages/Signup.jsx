import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../lib/auth";

function Signup() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
  });
  const [error, setError] = useState("");
  const navigate = useNavigate();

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
