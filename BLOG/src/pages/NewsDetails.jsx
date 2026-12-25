import { memo, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, isUserAuthenticated } from "../lib/auth";
import { getDescriptionWithoutHashtags } from "../lib/hashtags";
import NewsMediaCarousel from "../component/NewsMediaCarousel";

function getId(value) {
  return String(value?._id ?? value ?? "");
}

function NewsDetails() {
  const { id } = useParams();
  const [news, setNews] = useState(null);
  const [error, setError] = useState("");
  const [likes, setLikes] = useState(0);
  const [liked, setLiked] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [actionError, setActionError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [replyingTo, setReplyingTo] = useState(null);
  const [replyText, setReplyText] = useState("");
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editCommentText, setEditCommentText] = useState("");
  const [commentFeedback, setCommentFeedback] = useState({});
  const [reportedItems, setReportedItems] = useState([]);
  const [shareMessage, setShareMessage] = useState("");
  const [activeCommentOptions, setActiveCommentOptions] = useState(null);
  const longPressTimer = useRef(null);
  const longPressTriggered = useRef(false);
  const userData = (() => {
    try {
      return JSON.parse(localStorage.getItem("userData") || "null");
    } catch {
      return null;
    }
  })();
  const currentUserId = userData?.id || userData?._id;

  useEffect(
    () => () => {
      if (longPressTimer.current) {
        window.clearTimeout(longPressTimer.current);
      }
    },
    [],
  );

  useEffect(() => {
    function closeCommentOptions(event) {
      if (
        event.target instanceof Element &&
        !event.target.closest(".comment-item")
      ) {
        setActiveCommentOptions(null);
      }
    }

    document.addEventListener("pointerdown", closeCommentOptions);
    return () => {
      document.removeEventListener("pointerdown", closeCommentOptions);
    };
  }, []);

  function startCommentLongPress(event, commentId) {
    if (event.pointerType === "mouse" && event.button !== 0) return;

    window.clearTimeout(longPressTimer.current);
    longPressTriggered.current = false;
    setActiveCommentOptions(null);
    longPressTimer.current = window.setTimeout(() => {
      longPressTriggered.current = true;
      setActiveCommentOptions(commentId);
    }, 2000);
  }

  function stopCommentLongPress() {
    window.clearTimeout(longPressTimer.current);
    if (longPressTriggered.current) {
      window.setTimeout(() => {
        longPressTriggered.current = false;
      }, 0);
    }
  }

  function suppressLongPressClick(event) {
    if (!longPressTriggered.current) return;
    event.preventDefault();
    event.stopPropagation();
    longPressTriggered.current = false;
  }

  useEffect(() => {
    let isMounted = true;

    api
      .get(`/get/${id}`)
      .then((response) => {
        if (isMounted) {
          setNews(response.data);
          setLikes(response.data.likes?.length || 0);
          setLiked(
            Boolean(
              userData?.id &&
              response.data.likes?.some(
                (userId) =>
                  (typeof userId === "string" ? userId : userId._id) ===
                  userData.id,
              ),
            ),
          );
        }
      })
      .catch(() => {
        if (isMounted) setError("News could not be loaded.");
      });

    return () => {
      isMounted = false;
    };
  }, [id, userData?.id]);

  const [related, setRelated] = useState([]);
  useEffect(() => {
    if (!news?.Category) return;
    let active = true;
    api.get("/get", { params: { category: news.Category, limit: 6, page: 1 } })
      .then(r => { if (active) setRelated((r.data.data || []).filter(x => x._id !== id).slice(0, 3)); })
      .catch(() => { if (active) setRelated([]); });
    return () => { active = false; };
  }, [id, news?.Category]);

  async function handleLike() {
    setActionError("");
    try {
      const response = await api.post(`/get/${id}/like`);
      setLiked(response.data.liked);
      setLikes(response.data.likes);
    } catch (requestError) {
      setActionError(
        requestError.response?.data?.message || "Like could not be updated.",
      );
    }
  }

  async function handleComment(event) {
    event.preventDefault();
    if (!commentText.trim()) return;

    setIsSubmitting(true);
    setActionError("");
    try {
      const response = await api.post(`/get/${id}/comments`, {
        text: commentText.trim(),
      });
      setNews((current) => ({
        ...current,
        comments: [...(current.comments || []), response.data.comment],
      }));
      setCommentText("");
    } catch (requestError) {
      setActionError(
        requestError.response?.data?.message || "Comment could not be posted.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  function startEditingComment(comment) {
    setEditingCommentId(comment._id);
    setEditCommentText(comment.text);
  }

  function cancelEditingComment() {
    setEditingCommentId(null);
    setEditCommentText("");
  }

  async function handleEditComment(event, comment) {
    event.preventDefault();
    const text = editCommentText.trim();
    if (!text) return;

    try {
      const response = await api.patch(
        `/get/${id}/comments/${comment._id}`,
        { text },
      );
      setNews((current) => ({
        ...current,
        comments: current.comments.map((entry) =>
          entry._id === comment._id ? response.data.comment : entry,
        ),
      }));
      cancelEditingComment();
      setCommentFeedback((current) => ({ ...current, [comment._id]: "" }));
    } catch (requestError) {
      setCommentFeedback((current) => ({
        ...current,
        [comment._id]:
          requestError.response?.data?.message || "Comment could not be edited.",
      }));
    }
  }

  async function handleDeleteComment(comment) {
    setActiveCommentOptions(null);
    if (!window.confirm("Do you really want to delete this comment and its replies?")) return;

    try {
      await api.delete(`/get/${id}/comments/${comment._id}`);
      setNews((current) => ({
        ...current,
        comments: current.comments.filter(
          (entry) => entry._id !== comment._id,
        ),
      }));
    } catch (requestError) {
      setCommentFeedback((current) => ({
        ...current,
        [comment._id]:
          requestError.response?.data?.message || "Comment could not be deleted.",
      }));
    }
  }

  function toggleReplyForm(commentId, parentReplyId = null) {
    setReplyingTo((current) =>
      current?.commentId === commentId &&
      current?.parentReplyId === parentReplyId
        ? null
        : { commentId, parentReplyId },
    );
    setReplyText("");
  }

  async function handleCommentLike(comment) {
    try {
      const response = await api.post(
        `/get/${id}/comments/${comment._id}/like`,
      );
      setNews((current) => ({
        ...current,
        comments: current.comments.map((entry) => {
          if (entry._id !== comment._id) return entry;

          const likes = entry.likes || [];
          return {
            ...entry,
            likes: response.data.liked
              ? [...likes, currentUserId]
              : likes.filter(
                  (userId) =>
                    (typeof userId === "string" ? userId : userId._id) !==
                    currentUserId,
                ),
          };
        }),
      }));
    } catch (requestError) {
      setCommentFeedback((current) => ({
        ...current,
        [comment._id]:
          requestError.response?.data?.message || "Comment like failed.",
      }));
    }
  }

  async function handleReply(event, commentId, parentReplyId = null) {
    event.preventDefault();
    if (!replyText.trim()) return;

    setIsSubmitting(true);
    try {
      const response = await api.post(
        `/get/${id}/comments/${commentId}/replies`,
        { text: replyText.trim(), parentReplyId },
      );
      setNews((current) => ({
        ...current,
        comments: current.comments.map((comment) => {
          if (comment._id !== commentId) return comment;
          return {
            ...comment,
            replies: [...(comment.replies || []), response.data.reply],
          };
        }),
      }));
      setReplyText("");
      setReplyingTo(null);
      setCommentFeedback((current) => ({ ...current, [commentId]: "" }));
    } catch (requestError) {
      setCommentFeedback((current) => ({
        ...current,
        [commentId]:
          requestError.response?.data?.message || "Reply could not be posted.",
      }));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleReplyLike(comment, reply) {
    try {
      const response = await api.post(
        `/get/${id}/comments/${comment._id}/replies/${reply._id}/like`,
      );
      setNews((current) => ({
        ...current,
        comments: current.comments.map((entry) =>
          entry._id === comment._id
            ? {
                ...entry,
                replies: entry.replies.map((item) => {
                  if (item._id !== reply._id) return item;
                  const currentLikes = item.likes || [];
                  return {
                    ...item,
                    likes: response.data.liked
                      ? [...currentLikes, currentUserId]
                      : currentLikes.filter(
                          (userId) => getId(userId) !== currentUserId,
                        ),
                  };
                }),
              }
            : entry,
        ),
      }));
    } catch (requestError) {
      setCommentFeedback((current) => ({
        ...current,
        [reply._id]:
          requestError.response?.data?.message || "Reply like could not be updated.",
      }));
    }
  }

  async function handleDeleteReply(comment, reply) {
    if (!window.confirm("Do you really want to delete this reply?")) return;

    try {
      const response = await api.delete(
        `/get/${id}/comments/${comment._id}/replies/${reply._id}`,
      );
      setNews((current) => ({
        ...current,
        comments: current.comments.map((entry) =>
          entry._id === comment._id ? response.data.comment : entry,
        ),
      }));
    } catch (requestError) {
      setCommentFeedback((current) => ({
        ...current,
        [reply._id]:
          requestError.response?.data?.message || "Reply could not be deleted.",
      }));
    }
  }

  async function handleReport(comment, reply = null) {
    setActiveCommentOptions(null);
    const target = reply || comment;
    const targetType = reply ? "reply" : "comment";
    const reason = window.prompt(
      `Why are you reporting this ${targetType}? (Optional)`,
      "",
    );
    if (reason === null) {
      return;
    }

    try {
      const endpoint = reply
        ? `/get/${id}/comments/${comment._id}/replies/${reply._id}/report`
        : `/get/${id}/comments/${comment._id}/report`;
      await api.post(endpoint, { reason });
      setReportedItems((current) => [...current, target._id]);
      setCommentFeedback((current) => ({
        ...current,
        [target._id]: "Report submitted.",
      }));
    } catch (requestError) {
      setCommentFeedback((current) => ({
        ...current,
        [target._id]:
          requestError.response?.data?.message ||
          `${targetType} report could not be submitted.`,
      }));
    }
  }

  function isReplyFormOpen(commentId, parentReplyId = null) {
    return (
      replyingTo?.commentId === commentId &&
      replyingTo?.parentReplyId === parentReplyId
    );
  }

  function renderReplyForm(commentId, parentReplyId = null) {
    const inputId = parentReplyId
      ? `reply-to-${parentReplyId}`
      : `reply-${commentId}`;

    return (
      <form
        className="reply-form"
        onSubmit={(event) => handleReply(event, commentId, parentReplyId)}
      >
        <label className="visually-hidden" htmlFor={inputId}>
          Write a reply
        </label>
        <textarea
          id={inputId}
          maxLength={1000}
          placeholder="Write a reply..."
          value={replyText}
          onChange={(event) => setReplyText(event.target.value)}
          required
        />
        <button
          type="submit"
          disabled={isSubmitting || !replyText.trim()}
        >
          {isSubmitting ? "Posting..." : "Post reply"}
        </button>
      </form>
    );
  }

  function renderReply(comment, reply) {
    const isOwner =
      currentUserId && getId(reply.user) === getId(currentUserId);
    const parentReply = comment.replies?.find(
      (entry) => getId(entry._id) === getId(reply.parentReplyId),
    );
    const canDelete =
      isOwner ||
      (currentUserId &&
        (getId(comment.user) === getId(currentUserId) ||
          getId(parentReply?.user) === getId(currentUserId) ||
          getId(news.createdBy) === getId(currentUserId)));
    const isLiked = reply.likes?.some(
      (userId) => getId(userId) === getId(currentUserId),
    );
    const childReplies = (comment.replies || []).filter(
      (entry) => getId(entry.parentReplyId) === getId(reply._id),
    );

    return (
      <li className="reply-item" key={reply._id}>
        <div className="comment-heading">
          <strong>{reply.user?.name || "Reader"}</strong>
          <time dateTime={reply.createdAt}>
            {new Date(reply.createdAt).toLocaleDateString()}
          </time>
        </div>
        <p>{reply.text}</p>
        <div className="comment-actions">
          {isUserAuthenticated() ? (
            <button
              type="button"
              aria-pressed={Boolean(isLiked)}
              onClick={() => handleReplyLike(comment, reply)}
            >
              {isLiked ? "♥ Liked" : "♡ Like"}{" "}
              <span>{reply.likes?.length || 0}</span>
            </button>
          ) : (
            <Link to="/login" state={{ from: `/news/${id}#comments` }}>
              ♡ Like <span>{reply.likes?.length || 0}</span>
            </Link>
          )}
          {isUserAuthenticated() ? (
            <button
              type="button"
              onClick={() => toggleReplyForm(comment._id, reply._id)}
            >
              Reply
            </button>
          ) : (
            <Link to="/login" state={{ from: `/news/${id}#comments` }}>
              Reply
            </Link>
          )}
          {isUserAuthenticated() ? (
            <button
              type="button"
              disabled={reportedItems.includes(reply._id)}
              onClick={() => handleReport(comment, reply)}
            >
              {reportedItems.includes(reply._id) ? "Reported" : "Report"}
            </button>
          ) : (
            <Link to="/login" state={{ from: `/news/${id}#comments` }}>
              Report
            </Link>
          )}
          {canDelete ? (
            <button type="button" onClick={() => handleDeleteReply(comment, reply)}>
              Delete
            </button>
          ) : null}
        </div>
        {commentFeedback[reply._id] ? (
          <p className="comment-feedback" role="status">
            {commentFeedback[reply._id]}
          </p>
        ) : null}
        {isReplyFormOpen(comment._id, reply._id)
          ? renderReplyForm(comment._id, reply._id)
          : null}
        {childReplies.length ? (
          <ul className="reply-list">
            {childReplies.map((childReply) => renderReply(comment, childReply))}
          </ul>
        ) : null}
      </li>
    );
  }

  async function handleShare() {
    const shareData = { title: news.Title, url: window.location.href };
    setShareMessage("");
    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(shareData.url);
        setShareMessage("Article link copied.");
      }
    } catch (shareError) {
      if (shareError.name !== "AbortError") {
        setShareMessage("Could not share this article.");
      }
    }
  }

  if (error) {
    return (
      <main className="news-details">
        <p>{error}</p>
        <Link to="/home">Back to Home</Link>
      </main>
    );
  }

  if (!news) {
    return <main className="news-details">Loading news...</main>;
  }

  const imageUrl = news.ImageURL || news.img;
  const hashtags = news.hashtags || [];
  const description = getDescriptionWithoutHashtags(
    news.Description,
    hashtags,
  );
  const isPostOwner =
    currentUserId && getId(news.createdBy) === getId(currentUserId);

  return (
    <main className="news-details">
      <Link to="/home">Back to Home</Link>
      <h1>{news.Title}</h1>

      <NewsMediaCarousel item={news} />

      <div className="news-card-meta">
        <span>{news.Category || "Uncategorized"}</span>
        <span>{news.city || "Unknown city"}</span>
      </div>

      <p className="news-details-description">{description}</p>
      {hashtags.length ? (
        <div className="news-details-hashtags" aria-label="News hashtags">
          {hashtags.map((tag) => (
            <Link key={tag} to={`/tags/${encodeURIComponent(tag)}`}>
              #{tag}
            </Link>
          ))}
        </div>
      ) : null}

      <section className="news-engagement" aria-label="Article engagement">
        <div className="news-engagement-actions">
          {isUserAuthenticated() ? (
            <button
              className={`engagement-button${liked ? " is-liked" : ""}`}
              type="button"
              onClick={handleLike}
              aria-pressed={liked}
            >
              {liked ? "♥ Liked" : "♡ Like"} <span>{likes}</span>
            </button>
          ) : (
            <Link
              className="engagement-button"
              to="/login"
              state={{ from: `/news/${id}` }}
            >
              ♡ Like <span>{likes}</span>
            </Link>
          )}
          <button
            className="engagement-button"
            type="button"
            onClick={handleShare}
          >
            Share ↗
          </button>
        </div>

        {shareMessage ? (
          <p className="engagement-status" role="status">
            {shareMessage}
          </p>
        ) : null}
        {actionError ? (
          <p className="engagement-error" role="alert">
            {actionError}
          </p>
        ) : null}

        <section
          className="comments-section"
          aria-labelledby="comments-heading"
        >
          <h2 id="comments">
            Comments <span>{news.comments?.length || 0}</span>
          </h2>
          {isUserAuthenticated() ? (
            <form className="comment-form" onSubmit={handleComment}>
              <label className="visually-hidden" htmlFor="comment-text">
                Write a comment
              </label>
              <textarea
                id="comment-text"
                maxLength={2000}
                placeholder="Share your thoughts..."
                value={commentText}
                onChange={(event) => setCommentText(event.target.value)}
                required
              />
              <button
                className="primary-button"
                type="submit"
                disabled={isSubmitting || !commentText.trim()}
              >
                {isSubmitting ? "Posting..." : "Post comment"}
              </button>
            </form>
          ) : (
            <p className="comments-login-prompt">
              <Link to="/login" state={{ from: `/news/${id}#comments` }}>
                Log in
              </Link>{" "}
              to like and join the conversation.
            </p>
          )}

          {news.comments?.length ? (
            <ul className="comment-list">
              {news.comments.map((comment) => {
                const isOwner =
                  currentUserId &&
                  getId(comment.user) === getId(currentUserId);
                const canDeleteComment = isOwner || isPostOwner;
                const isLiked = comment.likes?.some(
                  (userId) => getId(userId) === getId(currentUserId),
                );
                const topLevelReplies = (comment.replies || []).filter(
                  (reply) => !reply.parentReplyId,
                );

                return (
                  <li
                    className="comment-item"
                    key={comment._id}
                    tabIndex={0}
                    aria-label={`Comment by ${comment.user?.name || "Reader"}`}
                    onPointerDown={(event) =>
                      startCommentLongPress(event, comment._id)
                    }
                    onPointerUp={stopCommentLongPress}
                    onPointerLeave={() =>
                      window.clearTimeout(longPressTimer.current)
                    }
                    onPointerCancel={stopCommentLongPress}
                    onContextMenu={(event) => event.preventDefault()}
                    onClickCapture={suppressLongPressClick}
                    onKeyDown={(event) => {
                      if (
                        event.target === event.currentTarget &&
                        (event.key === "Enter" || event.key === " ")
                      ) {
                        event.preventDefault();
                        setActiveCommentOptions((current) =>
                          current === comment._id ? null : comment._id,
                        );
                      }
                    }}
                  >
                    {activeCommentOptions === comment._id ? (
                      <div
                        className="comment-options-popover"
                        role="toolbar"
                        aria-label="Comment actions"
                        onPointerDown={(event) => event.stopPropagation()}
                      >
                        {isOwner ? (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveCommentOptions(null);
                              startEditingComment(comment);
                            }}
                          >
                            Edit
                          </button>
                        ) : null}
                        {canDeleteComment ? (
                          <button
                            className="comment-option-delete"
                            type="button"
                            onClick={() => handleDeleteComment(comment)}
                          >
                            Delete
                          </button>
                        ) : null}
                        {isUserAuthenticated() ? (
                          <button
                            type="button"
                            disabled={reportedItems.includes(comment._id)}
                            onClick={() => handleReport(comment)}
                          >
                            {reportedItems.includes(comment._id)
                              ? "Reported"
                              : "Report"}
                          </button>
                        ) : (
                          <Link
                            to="/login"
                            state={{ from: `/news/${id}#comments` }}
                          >
                            Report
                          </Link>
                        )}
                      </div>
                    ) : null}
                    <div className="comment-heading">
                      <strong>{comment.user?.name || "Reader"}</strong>
                      <time dateTime={comment.createdAt}>
                        {new Date(comment.createdAt).toLocaleDateString()}
                      </time>
                    </div>
                    {editingCommentId === comment._id ? (
                      <form
                        className="comment-edit-form"
                        onSubmit={(event) => handleEditComment(event, comment)}
                      >
                        <label
                          className="visually-hidden"
                          htmlFor={`edit-comment-${comment._id}`}
                        >
                          Edit comment
                        </label>
                        <textarea
                          id={`edit-comment-${comment._id}`}
                          maxLength={2000}
                          value={editCommentText}
                          onChange={(event) =>
                            setEditCommentText(event.target.value)
                          }
                          required
                        />
                        <button
                          type="submit"
                          disabled={!editCommentText.trim()}
                        >
                          Save
                        </button>
                        <button type="button" onClick={cancelEditingComment}>
                          Cancel
                        </button>
                      </form>
                    ) : (
                      <p>{comment.text}</p>
                    )}
                    <div className="comment-actions">
                      {isUserAuthenticated() ? (
                        <button
                          type="button"
                          aria-pressed={Boolean(isLiked)}
                          onClick={() => handleCommentLike(comment)}
                        >
                          {isLiked ? "♥ Liked" : "♡ Like"}{" "}
                          <span>{comment.likes?.length || 0}</span>
                        </button>
                      ) : (
                        <Link
                          to="/login"
                          state={{ from: `/news/${id}#comments` }}
                        >
                          ♡ Like <span>{comment.likes?.length || 0}</span>
                        </Link>
                      )}
                      {isUserAuthenticated() ? (
                        <button
                          type="button"
                          onClick={() => toggleReplyForm(comment._id)}
                        >
                          Reply
                        </button>
                      ) : (
                        <Link
                          to="/login"
                          state={{ from: `/news/${id}#comments` }}
                        >
                          Reply
                        </Link>
                      )}
                      {canDeleteComment && <button type="button" className="comment-option-delete" onClick={() => handleDeleteComment(comment)}>Delete</button>}
                      {isUserAuthenticated() && <button type="button" disabled={reportedItems.includes(comment._id)} onClick={() => handleReport(comment)}>{reportedItems.includes(comment._id) ? "Reported" : "Report"}</button>}
                    </div>
                    {isReplyFormOpen(comment._id)
                      ? renderReplyForm(comment._id)
                      : null}
                    {topLevelReplies.length ? (
                      <ul className="reply-list">
                        {topLevelReplies.map((reply) =>
                          renderReply(comment, reply),
                        )}
                      </ul>
                    ) : null}
                    {commentFeedback[comment._id] ? (
                      <p className="comment-feedback" role="status">
                        {commentFeedback[comment._id]}
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="empty-comments">
              No comments yet. Start the conversation.
            </p>
          )}
        </section>
      </section>
      {related.length > 0 && <section className="related-stories"><h2>Related news</h2><ul>{related.map(item => <li key={item._id}><Link to={`/news/${item._id}`}>{item.Title}</Link> · {item.city}</li>)}</ul></section>}
    </main>
  );
}

export default memo(NewsDetails);
