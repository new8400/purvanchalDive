import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Home from "../component/home";
import { api } from "../lib/auth";

function AdminPanel() {
  const adminUser = JSON.parse(localStorage.getItem("adminUser") || "null");
  const [overview, setOverview] = useState(null);
  const [overviewError, setOverviewError] = useState("");
  useEffect(() => { api.get("/admin/overview").then(r => setOverview(r.data)).catch(() => setOverviewError("Overview unavailable.")); }, []);
  async function toggleHighlight(item, key) {
    try {
      const r = await api.patch(`/admin/highlights/${item._id}`, { [key]: !item[key] });
      setOverview(v => ({ ...v, items: v.items.map(x => x._id === item._id ? r.data : key === "featured" && r.data.featured ? { ...x, featured: false } : x) }));
      setOverviewError("");
    } catch { setOverviewError("Highlight could not be updated."); }
  }
  const [reports, setReports] = useState([]);
  const [reportError, setReportError] = useState("");

  useEffect(() => {
    api
      .get("/admin/reports")
      .then((response) => setReports(response.data))
      .catch((error) => {
        setReportError(
          error.response?.data?.message || "Reports could not be loaded.",
        );
      });
  }, []);

  async function markReviewed(reportId) {
    try {
      await api.patch(`/admin/reports/${reportId}`);
      setReports((current) =>
        current.map((report) =>
          report._id === reportId ? { ...report, status: "reviewed" } : report,
        ),
      );
    } catch (error) {
      setReportError(
        error.response?.data?.message || "Report could not be updated.",
      );
    }
  }

  return (
    <main className="admin-panel">
      <h1>Admin Panel</h1>
      <p>Welcome, {adminUser?.email || "Admin"}.</p>
      <div className="admin-actions">
        <Link to="/addnews">Add News</Link>
      </div>
      <section className="editor-highlights"><h2>Editorial dashboard</h2>
        {overviewError && <p role="alert">{overviewError}</p>}
        {overview && <><p>{overview.stories} stories · {overview.users} users · {overview.views} views</p>
          <h3>Manage highlights (latest 100)</h3>
          {overview.items.map(item => <div className="editor-row" key={item._id}><Link to={`/news/${item._id}`}>{item.Title}</Link>
            <button onClick={() => toggleHighlight(item, "featured")}>{item.featured ? "Unfeature" : "Feature"}</button>
            <button onClick={() => toggleHighlight(item, "breaking")}>{item.breaking ? "Remove breaking" : "Mark breaking"}</button></div>)}</>}
      </section>
      <section className="admin-reports" aria-labelledby="reports-heading">
        <div className="admin-reports-heading">
          <h2 id="reports-heading">Comment reports</h2>
          <span>
            {reports.filter((report) => report.status === "open").length} open
          </span>
        </div>
        {reportError ? <p role="alert">{reportError}</p> : null}
        {reports.length ? (
          <ul className="admin-report-list">
            {reports.map((report) => (
              <li className="admin-report" key={report._id}>
                <div className="admin-report-meta">
                  <strong>{report.news?.Title || "Deleted article"}</strong>
                  <span className={`report-status is-${report.status}`}>
                    {report.status}
                  </span>
                </div>
                <p className="report-target">
                  Reported {report.targetType || "comment"}
                </p>
                <blockquote>{report.commentText}</blockquote>
                <p>{report.reason}</p>
                <p className="admin-report-byline">
                  Reported by {report.reportedBy?.name || "Unknown user"}
                  {report.reportedBy?.email
                    ? ` (${report.reportedBy.email})`
                    : ""}
                  {report.commentOwner?.name
                    ? ` · ${
                        report.targetType === "reply" ? "Reply" : "Comment"
                      } by ${report.commentOwner.name}`
                    : ""}
                </p>
                <time dateTime={report.createdAt}>
                  {new Date(report.createdAt).toLocaleString()}
                </time>
                {report.status === "open" ? (
                  <button
                    type="button"
                    onClick={() => markReviewed(report._id)}
                  >
                    Mark reviewed
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p>No comment reports yet.</p>
        )}
      </section>
      <Home adminView />
    </main>
  );
}

export default AdminPanel;
