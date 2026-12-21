import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../lib/auth";

export default function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault(); setError("");
    if (password !== confirm) return setError("Passwords do not match.");
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    setLoading(true);
    try {
      await api.post(`/auth/reset-password/${encodeURIComponent(token)}`, { password });
      navigate("/login", { replace: true, state: { recoveryMessage: "Password updated. Please sign in with your new password." } });
    } catch (err) {
      setError(err.response?.data?.message || "Could not reset password. Request a new link.");
    } finally { setLoading(false); }
  }

  return <main className="admin-auth">
    <p className="auth-eyebrow">SECURE YOUR ACCOUNT</p>
    <h1>Create new password</h1>
    <p>Choose a new password with at least 8 characters.</p>
    <form onSubmit={handleSubmit}>
      <label htmlFor="new-password">New password</label>
      <input id="new-password" type="password" autoComplete="new-password" minLength="8" required value={password} onChange={e => setPassword(e.target.value)} />
      <label htmlFor="confirm-password">Confirm password</label>
      <input id="confirm-password" type="password" autoComplete="new-password" minLength="8" required value={confirm} onChange={e => setConfirm(e.target.value)} />
      {error && <p role="alert">{error}</p>}
      <button disabled={loading}>{loading ? "Updating…" : "Update password"}</button>
    </form>
    <p><Link to="/login">Back to login</Link></p>
  </main>;
}
