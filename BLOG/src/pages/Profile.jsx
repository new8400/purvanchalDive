import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, clearUserAuth } from "../lib/auth";

export default function Profile() {
  const [data,setData]=useState(null);
  const [name,setName]=useState("");
  const [bio,setBio]=useState("");
  const [editing,setEditing]=useState(false);
  const [error,setError]=useState("");
  const [saving,setSaving]=useState(false);
  useEffect(()=>{api.get("/auth/me").then(r=>{setData(r.data);setName(r.data.user.name||"");setBio(r.data.user.bio||"");}).catch(e=>setError(e.response?.data?.message||"Could not load profile."));},[]);
  async function save(e){e.preventDefault();setSaving(true);setError("");try{const r=await api.patch("/auth/me",{name,bio});setData(v=>({...v,user:r.data.user}));setEditing(false);}catch(e){setError(e.response?.data?.message||"Profile could not be updated.");}finally{setSaving(false);}}
  if(error&&!data)return <main className="profile-page"><p role="alert">{error}</p><Link to="/login">Sign in again</Link></main>;
  if(!data)return <main className="profile-page">Loading profile…</main>;
  const u=data.user;
  return <main className="profile-page">
    <section className="profile-hero">
      <img className="profile-avatar" src={u.avatarUrl||"https://www.gravatar.com/avatar/?d=mp"} alt="Profile"/>
      <div className="profile-identity"><span className="auth-eyebrow">READER PROFILE</span><h1>{u.name}</h1><p>{u.email}</p><p>{u.bio||"Welcome to the Purvanchal Dive community."}</p><span className="profile-count">{data.posts.length} published {data.posts.length===1?"story":"stories"}</span></div>
      <button className="primary-button profile-edit-button" onClick={()=>setEditing(v=>!v)}>{editing?"Cancel":"Edit profile"}</button>
    </section>
    {editing&&<form className="profile-edit-form" onSubmit={save}><label>Name<input value={name} onChange={e=>setName(e.target.value)} maxLength="80" required/></label><label>Bio<textarea value={bio} onChange={e=>setBio(e.target.value)} maxLength="300" rows="3"/></label>{error&&<p role="alert">{error}</p>}<button className="primary-button" disabled={saving}>{saving?"Saving…":"Save changes"}</button></form>}
    <section className="profile-posts"><div className="profile-section-heading"><h2>Your stories</h2><Link to="/addnews">＋ Publish story</Link></div>
      {data.posts.length===0?<div className="profile-empty">You haven't published any stories yet. <Link to="/addnews">Share your first story</Link>.</div>:<div className="profile-post-grid">{data.posts.map(post=><Link className="profile-post-card" key={post._id} to={"/news/"+post._id}><img src={post.Media?.[0]?.url||post.ImageURL||"https://placehold.co/600x400?text=Purvanchal+Dive"} alt=""/><div><strong>{post.Title}</strong><small>{post.city||"Purvanchal"} · {post.Category||"News"}</small></div></Link>)}</div>}
    </section>
  </main>;
}
