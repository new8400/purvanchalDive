import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/auth";
import { PURVANCHAL_DISTRICTS } from "../lib/cities";
export default function Trending() {
 const [city,setCity]=useState(()=>localStorage.getItem("pd-follow-city") || "");
 const [items,setItems]=useState([]); const [loading,setLoading]=useState(true); const [error,setError]=useState(false);
 useEffect(()=>{let active=true; api.get("/highlights").then(r=>{if(active)setItems(r.data.trending || []);}).catch(()=>{if(active)setError(true);}).finally(()=>{if(active)setLoading(false);}); return ()=>{active=false;};},[]);
 return <main className="news-page"><h1>Trending News</h1><div className="reader-tools"><label>Follow city <select value={city} onChange={e=>{setCity(e.target.value);localStorage.setItem("pd-follow-city",e.target.value);}}><option value="">All cities</option>{PURVANCHAL_DISTRICTS.map(c=><option key={c}>{c}</option>)}</select></label></div>
 {loading ? <p>Loading…</p> : error ? <p>Trending news could not be loaded.</p> : <section className="pd-trending"><h2>Most read</h2>{items.some(x=>!city || x.city === city) ? items.filter(x=>!city || x.city === city).map((x,i)=><Link key={x._id} to={`/news/${x._id}`}><b>{i+1}</b><span>{x.Title}</span></Link>) : <p>No trending stories yet.</p>}</section>}</main>;
}