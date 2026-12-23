import { memo, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { api } from "../lib/auth";
import { PURVANCHAL_DISTRICTS } from "../lib/cities";
import { NEWS_CATEGORIES } from "../lib/categories";

function Addnews() {
  const { register, handleSubmit, reset, watch, formState: { errors, isSubmitting } } = useForm();
  const [submissionError, setSubmissionError] = useState("");
  const selectedImages = watch("images");
  const previews = useMemo(() => Array.from(selectedImages || []).map(file => ({ name:file.name, url:URL.createObjectURL(file) })), [selectedImages]);

  async function onSubmit(data) {
    setSubmissionError("");
    const formData = new FormData();
    ["title","description","hashtags","category","city"].forEach(key => formData.append(key, data[key] || ""));
    Array.from(data.images || []).forEach(file => formData.append("images", file));
    try {
      await api.post("/post", formData);
      reset();
      alert("Your story has been published.");
    } catch (error) {
      setSubmissionError(error.response?.data?.message || "News could not be submitted.");
    }
  }

  return <main className="news-form-page">
    <section className="news-form-card">
      <p className="auth-eyebrow">PURVANCHAL DIVE • PUBLISHING DESK</p>
      <h2>Share a story</h2>
      <p className="form-intro">Publish a local update with up to 10 photographs. Images only — no video uploads.</p>
      <form className="news-form" onSubmit={handleSubmit(onSubmit)}>
        <div className="form-group"><label htmlFor="title">Headline</label><input id="title" placeholder="Write a clear news headline" {...register("title",{required:"Headline is required"})}/>{errors.title && <span role="alert">{errors.title.message}</span>}</div>
        <div className="form-group"><label htmlFor="news-images">Photographs (up to 10)</label>
          <input id="news-images" type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple {...register("images",{validate:{
            count:files => !files || files.length <= 10 || "Select no more than 10 images.",
            size:files => !files || Array.from(files).every(file=>file.size<=5*1024*1024) || "Each image must be 5 MB or smaller.",
            type:files => !files || Array.from(files).every(file=>["image/jpeg","image/png","image/webp","image/gif"].includes(file.type)) || "Only JPG, PNG, WebP or GIF images are allowed."
          }})}/>
          <small>JPG, PNG, WebP or GIF • Maximum 5 MB per image.</small>
          {errors.images && <span role="alert">{errors.images.message}</span>}
          {previews.length>0 && <div className="upload-preview-grid">{previews.map((p,i)=><div className="upload-preview" key={p.url}><img src={p.url} alt={p.name}/><span>{i+1}</span></div>)}</div>}
        </div>
        <div className="form-group"><label htmlFor="description">Story</label><textarea id="description" rows="6" placeholder="Write the details..." {...register("description",{required:"Story details are required"})}/>{errors.description && <span role="alert">{errors.description.message}</span>}</div>
        <div className="form-group"><label htmlFor="hashtags">Hashtags (optional)</label><input id="hashtags" placeholder="#localnews #purvanchal" {...register("hashtags")}/></div>
        <div className="form-row">
          <div className="form-group"><label htmlFor="category">Category</label><select id="category" {...register("category",{required:true})}><option value="">Select category</option>{NEWS_CATEGORIES.map(c=><option key={c.value} value={c.value}>{c.label}</option>)}</select></div>
          <div className="form-group"><label htmlFor="city">District / City</label><select id="city" {...register("city",{required:true})}><option value="">Select district</option>{PURVANCHAL_DISTRICTS.map(d=><option key={d} value={d}>{d}</option>)}</select></div>
        </div>
        {submissionError && <p role="alert">{submissionError}</p>}
        <button className="primary-button" type="submit" disabled={isSubmitting}>{isSubmitting?"Publishing…":"Publish story"}</button>
      </form>
    </section>
  </main>;
}
export default memo(Addnews);
