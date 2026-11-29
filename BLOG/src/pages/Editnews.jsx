import { memo, useEffect, useState } from "react";
import { api } from "../lib/auth";
import { PURVANCHAL_DISTRICTS } from "../lib/cities";
import { NEWS_CATEGORIES } from "../lib/categories";
import { useNavigate, useParams } from "react-router-dom";

function Editnews() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    title: "",
    ImageURL: "",
    description: "",
    category: "",
    city: "",
  });

  useEffect(() => {
    async function getNewsById() {
      try {
        const response = await api.get(`/get/${id}`);
        const item = response.data;

        setFormData({
          title: item?.Title || "",
          ImageURL: item?.ImageURL || item?.img || "",
          description: item?.Description || "",
          category: item?.Category || "",
          city: item?.city || "",
        });
      } catch (error) {
        console.log(error);
      }
    }

    if (id) getNewsById();
  }, [id]);

  function handleChange(e) {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();

    try {
      await api.put(`/update/${id}`, {
        title: formData.title,
        ImageURL: formData.ImageURL,
        description: formData.description,
        category: formData.category,
        city: formData.city,
      });

      alert("News updated successfully");
      navigate("/home");
    } catch (error) {
      console.log(error);
    }
  }

  return (
    <div>
      <h2>Edit News</h2>

      <form onSubmit={handleSubmit}>
        <label>Title</label>
        <input
          type="text"
          name="title"
          value={formData.title}
          onChange={handleChange}
        />

        <label>ImageURL</label>
        <input
          type="text"
          name="ImageURL"
          value={formData.ImageURL}
          onChange={handleChange}
        />

        <label>Description</label>
        <input
          type="text"
          name="description"
          value={formData.description}
          onChange={handleChange}
        />

        <label>Category</label>
        <select
          name="category"
          value={formData.category}
          onChange={handleChange}
        >
          <option value="">Select Category</option>
          {NEWS_CATEGORIES.map((category) => (
            <option key={category.value} value={category.value}>
              {category.label}
            </option>
          ))}
        </select>

        <label>City</label>
        <select name="city" value={formData.city} onChange={handleChange}>
          <option value="">Select City</option>
          {PURVANCHAL_DISTRICTS.map((district) => (
            <option key={district} value={district}>
              {district}
            </option>
          ))}
        </select>

        <button type="submit">Update</button>
      </form>
    </div>
  );
}

export default memo(Editnews);
