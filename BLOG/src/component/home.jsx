import { memo, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, isAdminAuthenticated, isUserAuthenticated } from "../lib/auth";
import { PURVANCHAL_DISTRICTS } from "../lib/cities";
import { NEWS_CATEGORIES } from "../lib/categories";
import { getDescriptionWithoutHashtags } from "../lib/hashtags";
import NewsMediaCarousel from "./NewsMediaCarousel";

function Home({ adminView = false, tagView = false }) {
  const { tag: routeTag } = useParams();
  const tagFilter = tagView ? routeTag?.replace(/^#/, "").toLowerCase() : "";
  const [news, setNews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedError, setFeedError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [highlights, setHighlights] = useState(null);
  useEffect(() => { let active = true; api.get("/highlights").then(r => { if (active) setHighlights(r.data); }).catch(() => {}); return () => { active = false; }; }, []);
  const [saved, setSaved] = useState(() => {
    try { return JSON.parse(localStorage.getItem("pd-saved") || "[]"); } catch { return []; }
  });
  const [followCity, setFollowCity] = useState(() => localStorage.getItem("pd-follow-city") || "");
  function toggleSaved(item) {
    const next = saved.some(x => x._id === item._id) ? saved.filter(x => x._id !== item._id) : [...saved, { _id:item._id, Title:item.Title, city:item.city, Category:item.Category }];
    localStorage.setItem("pd-saved", JSON.stringify(next)); setSaved(next);
  }
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCity, setSelectedCity] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [page, setPage] = useState(1);
  const [totalNews, setTotalNews] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [editingId, setEditingId] = useState(null);
  const [engagementFeedback, setEngagementFeedback] = useState({});
  const [editForm, setEditForm] = useState({
    title: "",
    ImageURL: "",
    description: "",
    category: "",
    city: "",
  });
  const navigate = useNavigate();
  const pageSize = 6;
  const currentUser = JSON.parse(localStorage.getItem("userData") || "null");
  const currentUserId = currentUser?.id || currentUser?._id;

  async function getNews(currentPage = page) {
    try {
      const response = await api.get("/get", {
        params: {
          page: currentPage,
          limit: pageSize,
          search: searchTerm.trim(),
          city: selectedCity,
          category: selectedCategory,
          tag: tagFilter,
        },
      });

      setNews(response.data.data);
      setTotalNews(response.data.total);
      setTotalPages(response.data.totalPages);
    } catch (error) {
      console.log(error);
    }
  }
  async function deleteNews(id) {
    if (!window.confirm("Do you really want to delete this post?")) return;
    try {
      await api.delete(`/delete/${id}`);
      await getNews(page);
    } catch (error) {
      console.log(error);
    }
  }

  function editNews(id) {
    const item = news.find((entry) => entry._id === id);
    if (!item) return;

    setEditingId(id);
    setEditForm({
      title: item.Title || "",
      ImageURL: item.ImageURL || item.img || "",
      description: item.Description || "",
      category: item.Category || "",
      city: item.city || "",
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setEditForm({
      title: "",
      ImageURL: "",
      description: "",
      category: "",
      city: "",
    });
  }

  function handleEditChange(event) {
    const { name, value } = event.target;
    setEditForm((current) => ({ ...current, [name]: value }));
  }

  async function saveEdit(id) {
    try {
      const response = await api.put(`/update/${id}`, {
        title: editForm.title,
        ImageURL: editForm.ImageURL,
        description: editForm.description,
        category: editForm.category,
        city: editForm.city,
      });

      setNews((current) =>
        current.map((item) =>
          item._id === id ? { ...item, ...response.data } : item,
        ),
      );
      cancelEdit();
    } catch (error) {
      console.log(error);
    }
  }

  async function toggleLike(item) {
    if (!currentUserId) return;

    try {
      const response = await api.post(`/get/${item._id}/like`);
      setNews((current) =>
        current.map((entry) => {
          if (entry._id !== item._id) return entry;

          const likes = entry.likes || [];
          const updatedLikes = response.data.liked
            ? [...likes, currentUserId]
            : likes.filter(
                (likedUserId) =>
                  (typeof likedUserId === "string"
                    ? likedUserId
                    : likedUserId._id) !== currentUserId,
              );

          return { ...entry, likes: updatedLikes };
        }),
      );
      setEngagementFeedback((current) => ({ ...current, [item._id]: "" }));
    } catch (error) {
      setEngagementFeedback((current) => ({
        ...current,
        [item._id]:
          error.response?.data?.message || "Like could not be updated.",
      }));
    }
  }

  async function shareNews(item) {
    const url = new URL(`/news/${item._id}`, window.location.origin).toString();

    try {
      if (navigator.share) {
        await navigator.share({ title: item.Title, url });
      } else {
        await navigator.clipboard.writeText(url);
        setEngagementFeedback((current) => ({
          ...current,
          [item._id]: "Article link copied.",
        }));
      }
    } catch (error) {
      if (error.name !== "AbortError") {
        setEngagementFeedback((current) => ({
          ...current,
          [item._id]: "Could not share this article.",
        }));
      }
    }
  }

  useEffect(() => {
    let active = true;
    setLoading(true);
    setFeedError(false);
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await api.get("/get", {
          params: {
            page, limit: pageSize, search: searchTerm.trim(),
            city: selectedCity, category: selectedCategory, tag: tagFilter,
          },
          signal: controller.signal,
        });
        if (active) {
          setNews(response.data.data || []);
          setTotalNews(response.data.total || 0);
          setTotalPages(response.data.totalPages || 0);
        }
      } catch (error) {
        if (active && error.name !== "CanceledError" && error.code !== "ERR_CANCELED") {
          setFeedError(true);
          console.error("News feed request failed:", error);
        }
      } finally {
        if (active) setLoading(false);
      }
    }, searchTerm ? 320 : 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [page, searchTerm, selectedCity, selectedCategory, tagFilter, retry]);

  function updateSearchTerm(event) {
    setSearchTerm(event.target.value);
    setPage(1);
  }

  function updateCity(event) {
    setSelectedCity(event.target.value);
    setPage(1);
  }

  function updateCategory(event) {
    setSelectedCategory(event.target.value);
    setPage(1);
  }

  return (
    <main className="news-page">
      {tagFilter ? (
        <Link className="tag-results-back" to="/home">
          ← All news
        </Link>
      ) : null}
      <h3>{tagFilter ? `News tagged #${tagFilter}` : "Purvanchal की हर खबर, सबसे पहले!"}</h3>
      {!tagFilter && <p className="home-news-subtitle">आपके शहर से लेकर पूरे पूर्वांचल तक की ताज़ा खबरें, स्थानीय अपडेट और हर ज़रूरी जानकारी — अब एक ही जगह।</p>}

      <label className="search-label" htmlFor="news-search">
        Search news
      </label>
      <input
        id="news-search"
        className="news-search"
        type="search"
        value={searchTerm}
        onChange={updateSearchTerm}
        placeholder="Search by title, description, or city"
      />

      <div className="news-filters">
        <div className="filter-field">
          <label htmlFor="city-filter">City</label>
          <select id="city-filter" value={selectedCity} onChange={updateCity}>
            <option value="">All Cities</option>
            {PURVANCHAL_DISTRICTS.map((district) => (
              <option key={district} value={district}>
                {district}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-field">
          <label htmlFor="category-filter">Category</label>
          <select
            id="category-filter"
            value={selectedCategory}
            onChange={updateCategory}
          >
            <option value="">All Categories</option>
            {NEWS_CATEGORIES.map((category) => (
              <option key={category.value} value={category.value}>
                {category.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {!adminView && !tagView && !searchTerm && !selectedCity && !selectedCategory && page === 1 && highlights && <section className="editor-highlights">
        {highlights.breaking?.length > 0 && <div className="pd-breaking"><strong>Breaking</strong><div>{highlights.breaking.map(x => <Link key={x._id} to={`/news/${x._id}`}>{x.Title}</Link>)}</div></div>}
        <div className="pd-spotlight">
          {highlights.featured && <Link className="pd-feature" to={`/news/${highlights.featured._id}`}>
            {(highlights.featured.ImageURL || highlights.featured.img || highlights.featured.Media?.find(m => m.url && m.mediaType !== "video")?.url) && <img src={highlights.featured.ImageURL || highlights.featured.img || highlights.featured.Media?.find(m => m.url && m.mediaType !== "video")?.url} alt="" loading="eager" fetchPriority="high" decoding="async" />}
            <div><span>Featured · {highlights.featured.city}</span><h2>{highlights.featured.Title}</h2></div>
          </Link>}
          {highlights.trending?.length > 0 && <aside className="pd-trending"><h2>Trending News</h2>{highlights.trending.slice(0,4).map((x,i) => <Link key={x._id} to={`/news/${x._id}`}><b>0{i+1}</b><span>{x.Title}</span></Link>)}</aside>}
        </div>
      </section>}
      {!adminView && !tagView && <div className="reader-tools">
        <label>Follow city <select value={followCity} onChange={e => {
          const city = e.target.value; setFollowCity(city); localStorage.setItem("pd-follow-city", city); setSelectedCity(city); setPage(1);
        }}><option value="">All cities</option>{PURVANCHAL_DISTRICTS.map(city => <option key={city} value={city}>{city}</option>)}</select></label>
        <details><summary>Saved stories ({saved.length})</summary>{saved.length ? saved.map(item => <p key={item._id}><Link to={`/news/${item._id}`}>{item.Title}</Link> <button type="button" onClick={() => toggleSaved(item)}>Remove</button></p>) : <p>No saved stories yet.</p>}</details>
      </div>}
      {!adminView && !tagView && !searchTerm && !selectedCity && !selectedCategory && page === 1 && <section className="pd-city-strip"><h2>City News</h2><div>{["Mau","Varanasi","Gorakhpur","Azamgarh"].filter(city => PURVANCHAL_DISTRICTS.includes(city)).map(city => <button key={city} type="button" onClick={() => {setSelectedCity(city); setPage(1);}}>{city} →</button>)}</div></section>}
      {!adminView && !tagView && <h2 className="pd-latest">{selectedCity ? `News · ${selectedCity}` : "Latest News"}</h2>}
      <p className="search-status">
        Showing {news.length} of {totalNews} news items
      </p>

      {loading && <div className="feed-skeleton" role="status" aria-label="खबरें लोड हो रही हैं"><span /><span /><span /></div>}
      {!loading && feedError && <div className="feed-error" role="alert">खबरें लोड नहीं हो सकीं। <button type="button" onClick={() => setRetry((n) => n + 1)}>फिर कोशिश करें</button></div>}

      <div className="news-grid">
        {!loading && !feedError && news.map((item, index) => {
          const imageUrl = item.ImageURL || item.img;

          return (
            <article
              className={`news-card${index === 0 && page === 1 && !searchTerm && !selectedCity && !selectedCategory && !tagFilter && !adminView ? " feed-lead" : ""}${editingId === item._id ? " is-editing" : ""}`}
              key={item._id}
            >
              {editingId !== item._id ? (
                <Link
                  className="news-card-link-overlay"
                  to={`/news/${item._id}`}
                  aria-label={`Read ${item.Title}`}
                />
              ) : null}
            {editingId === item._id ? (
              <div className="news-card-edit-form">
                <div className="form-group">
                  <label htmlFor={`edit-title-${item._id}`}>Title</label>
                  <input
                    id={`edit-title-${item._id}`}
                    type="text"
                    name="title"
                    value={editForm.title}
                    onChange={handleEditChange}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor={`edit-image-${item._id}`}>Image URL</label>
                  <input
                    id={`edit-image-${item._id}`}
                    type="text"
                    name="ImageURL"
                    value={editForm.ImageURL}
                    onChange={handleEditChange}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor={`edit-description-${item._id}`}>
                    Description
                  </label>
                  <textarea
                    id={`edit-description-${item._id}`}
                    name="description"
                    value={editForm.description}
                    onChange={handleEditChange}
                    rows="4"
                  />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor={`edit-category-${item._id}`}>
                      Category
                    </label>
                    <select
                      id={`edit-category-${item._id}`}
                      name="category"
                      value={editForm.category}
                      onChange={handleEditChange}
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
                    <label htmlFor={`edit-city-${item._id}`}>City</label>
                    <select
                      id={`edit-city-${item._id}`}
                      name="city"
                      value={editForm.city}
                      onChange={handleEditChange}
                    >
                      <option value="">Select City</option>
                      {PURVANCHAL_DISTRICTS.map((district) => (
                        <option key={district} value={district}>
                          {district}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="news-card-actions">
                  <button
                    className="news-card-save"
                    type="button"
                    onClick={() => saveEdit(item._id)}
                  >
                    Save
                  </button>
                  <button
                    className="news-card-cancel"
                    type="button"
                    onClick={cancelEdit}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <>
                <h4>{item.Title}</h4>

                <NewsMediaCarousel item={item} priority={page === 1 && news[0]?._id === item._id} />

                <p className="news-card-summary">
                  {getDescriptionWithoutHashtags(
                    item.Description,
                    item.hashtags,
                  )}
                </p>
                {item.hashtags?.length ? (
                  <div className="news-card-hashtags">
                    {item.hashtags.map((tag) => (
                      <Link
                        key={tag}
                        to={`/tags/${encodeURIComponent(tag)}`}
                        aria-label={`News tagged #${tag}`}
                      >
                        #{tag}
                      </Link>
                    ))}
                  </div>
                ) : null}
                <div className="news-card-meta">
                  <span>{Math.max(1, Math.ceil((item.Description || "").trim().split(/\s+/).length / 200))} min read</span>
                  <span>{item.Category || "Uncategorized"}</span>
                  <span>{item.city || "Unknown city"}</span>
                </div>

                <div className="news-card-engagement">
                  <button type="button" className="feed-engagement-button" aria-pressed={saved.some(x => x._id === item._id)} onClick={() => toggleSaved(item)}>{saved.some(x => x._id === item._id) ? "★ Saved" : "☆ Save"}</button>
                  {isUserAuthenticated() ? (
                    <button
                      className={`feed-engagement-button${
                        item.likes?.some(
                          (likedUserId) =>
                            (typeof likedUserId === "string"
                              ? likedUserId
                              : likedUserId._id) === currentUserId,
                        )
                          ? " is-liked"
                          : ""
                      }`}
                      type="button"
                      onClick={() => toggleLike(item)}
                      aria-pressed={Boolean(
                        item.likes?.some(
                          (likedUserId) =>
                            (typeof likedUserId === "string"
                              ? likedUserId
                              : likedUserId._id) === currentUserId,
                        ),
                      )}
                    >
                      {item.likes?.some(
                        (likedUserId) =>
                          (typeof likedUserId === "string"
                            ? likedUserId
                            : likedUserId._id) === currentUserId,
                      )
                        ? "♥ Liked"
                        : "♡ Like"}{" "}
                      <span>{item.likes?.length || 0}</span>
                    </button>
                  ) : (
                    <Link
                      className="feed-engagement-button"
                      to="/login"
                      state={{ from: `/news/${item._id}` }}
                    >
                      ♡ Like <span>{item.likes?.length || 0}</span>
                    </Link>
                  )}
                  <button
                    className="feed-engagement-button"
                    type="button"
                    onClick={() => shareNews(item)}
                  >
                    Share ↗
                  </button>
                  <Link
                    className="feed-engagement-button"
                    to={`/news/${item._id}#comments`}
                  >
                    Comment <span>{item.commentCount ?? item.comments?.length ?? 0}</span>
                  </Link>
                </div>
                {engagementFeedback[item._id] ? (
                  <p className="feed-engagement-feedback" role="status">
                    {engagementFeedback[item._id]}
                  </p>
                ) : null}

                <div className="news-card-actions">
                  <button
                    className="news-card-read-more"
                    type="button"
                    onClick={() => navigate(`/news/${item._id}`)}
                  >
                    Read More
                  </button>

                  {(adminView && isAdminAuthenticated()) ||
                  (currentUserId &&
                    item.createdBy &&
                    item.createdBy.toString() === currentUserId.toString()) ? (
                    <>
                      <button type="button" onClick={() => editNews(item._id)}>
                        Edit
                      </button>
                      <button
                        className="news-card-delete"
                        type="button"
                        onClick={() => deleteNews(item._id)}
                      >
                        Delete
                      </button>
                    </>
                  ) : null}
                </div>
              </>
            )}
            </article>
          );
        })}
      </div>

      {!loading && !feedError && news.length === 0 ? (
        <p>
          {tagFilter
            ? `No news found with #${tagFilter}.`
            : "No news found for the selected filters."}
        </p>
      ) : null}

      {totalPages > 1 ? (
        <nav className="pagination" aria-label="News pages">
          <button
            type="button"
            onClick={() => setPage((currentPage) => currentPage - 1)}
            disabled={page === 1}
          >
            Previous
          </button>
          <span>
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setPage((currentPage) => currentPage + 1)}
            disabled={page === totalPages}
          >
            Next
          </button>
        </nav>
      ) : null}
    </main>
  );
}

export default memo(Home);
