import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/auth";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError(""); setMessage(""); setLoading(true);
    try {
      const response = await api.post("/auth/forgot-password", { email });
      setMessage(response.data.message);
    } catch (err) {
      setError(err.response?.data?.message || "Request failed. Please try again.");
    } finally { setLoading(false); }
  }

  return <main className="admin-auth">
    <p className="auth-eyebrow">ACCOUNT RECOVERY</p>
    <h1>Forgot password?</h1>
    <p>Enter the email address linked to your account. If it is registered, we’ll send you a secure reset link.</p>
    <form onSubmit={handleSubmit}>
      <label htmlFor="recovery-email">Email address</label>
      <input id="recovery-email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" />
      {error && <p role="alert">{error}</p>}
      {message && <p className="auth-success" role="status">{message}</p>}
      <button disabled={loading}>{loading ? "Sending…" : "Send reset link"}</button>
    </form>
    <p><Link to="/login">← Back to login</Link></p>
  </main>;
}
