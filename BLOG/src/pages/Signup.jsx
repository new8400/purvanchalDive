import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../lib/auth";
import GoogleSignIn from "../component/GoogleSignIn";

export default function Signup() {
  const [credential,setCredential]=useState("");
  const [googleEmail,setGoogleEmail]=useState("");
  const [form,setForm]=useState({username:"",password:""});
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const navigate=useNavigate();
  async function handleGoogleCredential(token) {
    setError("");
    try {
      const result=await api.post("/auth/google/preview",{credential:token});
      setCredential(token); setGoogleEmail(result.data.email);
    } catch(e) { setError(e.response?.data?.message || "Google verification failed."); }
  }
  async function handleSubmit(event) {
    event.preventDefault(); setError(""); setBusy(true);
    try {
      const result=await api.post("/auth/google/signup",{credential,...form});
      localStorage.setItem("userToken",result.data.token);
      localStorage.setItem("userData",JSON.stringify(result.data.user));
      navigate("/home",{replace:true});
    } catch(e) { setError(e.response?.data?.message || "Account creation failed."); }
    finally { setBusy(false); }
  }
  return <main className="admin-auth signup-auth">
    <span className="auth-eyebrow">PURVANCHAL DIVE • JOIN THE COMMUNITY</span>
    <h1>Create your account</h1>
    <p>First verify your email with Google. Your verified email is automatically attached and cannot be edited here.</p>
    {!credential ? <GoogleSignIn onCredential={handleGoogleCredential} onError={setError}/> :
      <form onSubmit={handleSubmit}>
        <div className="verified-email"><span>✓ Google verified email</span><strong>{googleEmail}</strong><button type="button" onClick={()=>{setCredential("");setGoogleEmail("");}}>Change Google account</button></div>
        <label htmlFor="username">Choose username</label>
        <input id="username" autoComplete="username" minLength="3" maxLength="24" pattern="[A-Za-z0-9_]+" required value={form.username} onChange={e=>setForm(v=>({...v,username:e.target.value}))} placeholder="e.g. purvanchal_reader"/>
        <small>3–24 characters: letters, numbers and underscore.</small>
        <label htmlFor="password">Create password</label>
        <input id="password" type="password" autoComplete="new-password" minLength="8" required value={form.password} onChange={e=>setForm(v=>({...v,password:e.target.value}))} placeholder="At least 8 characters"/>
        {error&&<p role="alert">{error}</p>}
        <button type="submit" disabled={busy}>{busy?"Creating account…":"Create account"}</button>
      </form>}
    {error&&!credential&&<p role="alert">{error}</p>}
    <p>Already registered? <Link to="/login">Sign in</Link></p>
  </main>;
}
