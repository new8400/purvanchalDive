import { memo, useState } from "react";
import { useForm } from "react-hook-form";
import { api } from "../lib/auth";
import { PURVANCHAL_DISTRICTS } from "../lib/cities";
import { NEWS_CATEGORIES } from "../lib/categories";

function Addnews() {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm();
  const [submissionError, setSubmissionError] = useState("");
  const maxImageSize = 5 * 1024 * 1024;

  async function onSubmit(data) {
    setSubmissionError("");
    const formData = new FormData();
    formData.append("title", data.title);
    formData.append("description", data.description);
    formData.append("hashtags", data.hashtags || "");
    formData.append("category", data.category);
    formData.append("city", data.city);

    if (data.image?.[0]) {
      formData.append("image", data.image[0]);
    }

    try {
      await api.post("/post", formData);
      alert("news added successfully");
      reset();
    } catch (error) {
      setSubmissionError(
        error.response?.data?.message || "News could not be submitted.",
      );
    }
  }

  return (
    <main className="news-form-page">
      <div className="news-form-card">
        <h2>Add News</h2>

        <form className="news-form" onSubmit={handleSubmit(onSubmit)}>
          <div className="form-group">
            <label htmlFor="title">Title</label>
            <input
              id="title"
              type="text"
              {...register("title", { required: true })}
            />
          </div>

          <div className="form-group">
            <label htmlFor="news-image">Image</label>
            <input
              id="news-image"
              type="file"
              accept="image/jpeg,image/png,image/gif,image/webp"
              {...register("image", {
                validate: (files) =>
                  !files?.[0] ||
                  files[0].size <= maxImageSize ||
                  "Image must be 5 MB or smaller.",
              })}
            />
            {errors.image ? (
              <span role="alert">{errors.image.message}</span>
            ) : null}
          </div>

          <div className="form-group">
            <label htmlFor="description">Description</label>
            <textarea
              id="description"
              rows="5"
              {...register("description", { required: true })}
            />
          </div>

          <div className="form-group">
            <label htmlFor="hashtags">Hashtags (optional)</label>
            <input
              id="hashtags"
              type="text"
              {...register("hashtags")}
              placeholder="#localnews, #purvanchal"
            />
            <small>Separate hashtags with spaces or commas.</small>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="category">Category</label>
              <select
                id="category"
                {...register("category", { required: true })}
              >
                <option value="">Select Category</option>
                {NEWS_CATEGORIES.map((category) => (
                  <option key={category.value} value={category.value}>
                    {category.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="city">City</label>
              <select id="city" {...register("city", { required: true })}>
                <option value="">Select City</option>
                {PURVANCHAL_DISTRICTS.map((district) => (
                  <option key={district} value={district}>
                    {district}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {submissionError ? <p role="alert">{submissionError}</p> : null}
          <button
            className="primary-button"
            type="submit"
            disabled={isSubmitting}
          >
            {isSubmitting ? "Submitting..." : "Submit News"}
          </button>
        </form>
      </div>
    </main>
  );
}

export default memo(Addnews);
