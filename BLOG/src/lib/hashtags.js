export function getDescriptionWithoutHashtags(description, hashtags = []) {
  const text = typeof description === "string" ? description : "";
  const tagSuffix = hashtags.map((tag) => `#${tag}`).join(" ");

  if (!tagSuffix || !text.endsWith(tagSuffix)) return text;

  return text.slice(0, -tagSuffix.length).trimEnd();
}
