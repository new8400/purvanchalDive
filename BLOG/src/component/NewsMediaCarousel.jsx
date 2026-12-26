import { useState } from "react";

export default function NewsMediaCarousel({ item, priority = false }) {
  const images = (Array.isArray(item.Media) ? item.Media : [])
    .filter(media => media?.mediaType !== "video" && media?.url)
    .map(media => media.url);
  const allImages = images.length ? images : [item.ImageURL || item.img].filter(Boolean);
  const [active, setActive] = useState(0);
  if (!allImages.length) return null;
  const move = (step) => setActive(current => (current + step + allImages.length) % allImages.length);
  return <div className="news-media-carousel">
    <img className="news-card-image" src={allImages[active]} alt={item.Title || "News photograph"} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"} decoding="async" />
    {allImages.length > 1 && <>
      <button className="media-arrow media-prev" type="button" aria-label="Previous photo" onClick={() => move(-1)}>‹</button>
      <button className="media-arrow media-next" type="button" aria-label="Next photo" onClick={() => move(1)}>›</button>
      <span className="media-counter">{active + 1} / {allImages.length}</span>
    </>}
  </div>;
}
