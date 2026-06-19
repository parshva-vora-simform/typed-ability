import { protect } from "../react/protect";
import type { AppSubjects } from "./subjects";
import { useAbility } from "../react/context";
import { PermissionGate } from "../react/Can";
import type { Post, Comment, Tag, Report } from "./subjects";

interface AdminPageProps {
  posts: Post[];
  comments: Comment[];
  tags: Tag[];
  onDeletePost: (id: string) => void;
  onResolveReport: (id: string) => void;
  reports: Report[];
}

// Wrap AdminPageInner with protect() — the permission string is constrained to
// PermissionString<AppSubjects>, so "Post:manage" is checked at compile time.
export const AdminPage = protect<AppSubjects>(
  "Post:manage",
)(AdminPageInner);

function AdminPageInner({
  posts,
  comments,
  tags,
  onDeletePost,
  reports,
}: AdminPageProps): React.JSX.Element {
  const ability = useAbility<AppSubjects>();

  return (
    <div className="admin-page">
      <header className="admin-header">
        <h1>🛡 Admin Panel</h1>
        <p className="hint">Full access — you have Post:manage permission.</p>
      </header>

      {/* Stats */}
      <div className="admin-stats">
        <StatCard label="Total Posts" value={posts.length} icon="📝" />
        <StatCard label="Published" value={posts.filter((p) => p.published).length} icon="✅" />
        <StatCard label="Drafts" value={posts.filter((p) => !p.published).length} icon="📄" />
        <StatCard label="Comments" value={comments.length} icon="💬" />
        <StatCard label="Tags" value={tags.length} icon="🏷" />
        <StatCard
          label="Open Reports"
          value={reports.filter((r) => !r.resolved).length}
          icon="⚑"
        />
      </div>

      {/* Posts management */}
      <section className="admin-section">
        <h2>All Posts</h2>
        <table className="admin-table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Status</th>
              <th>Views</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {posts.map((post) => (
              <tr key={post.id}>
                <td>{post.title}</td>
                <td>
                  <span className={`badge ${post.published ? "badge-green" : "badge-gray"}`}>
                    {post.published ? "Published" : "Draft"}
                  </span>
                </td>
                <td>{post.views.toLocaleString()}</td>
                <td>
                  <button
                    className="btn btn-danger btn-xs"
                    onClick={() => onDeletePost(post.id)}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Flagged comments — gated by PermissionGate */}
      <PermissionGate<AppSubjects> permission="Comment:manage">
        <section className="admin-section">
          <h2>Flagged Comments</h2>
          {comments.filter((c) => c.flagged).length === 0 ? (
            <p className="hint">No flagged comments.</p>
          ) : (
            <ul>
              {comments
                .filter((c) => c.flagged)
                .map((c) => (
                  <li key={c.id} className="flagged-comment">
                    ⚑ {c.body}
                  </li>
                ))}
            </ul>
          )}
        </section>
      </PermissionGate>

      {/* Reports */}
      <PermissionGate<AppSubjects> permission="Report:manage">
        <section className="admin-section">
          <h2>Reports</h2>
          {reports.length === 0 ? (
            <p className="hint">No reports.</p>
          ) : (
            <ul>
              {reports.map((r) => (
                <li key={r.id} className={r.resolved ? "resolved" : "open-report"}>
                  #{r.id} — target: {r.targetId}{" "}
                  {r.resolved ? "✅ resolved" : "⚠️ open"}
                </li>
              ))}
            </ul>
          )}
        </section>
      </PermissionGate>

      {/* Ability introspection — dev/admin tool */}
      <section className="admin-section">
        <h2>Active Rules ({ability.rules.length})</h2>
        <details>
          <summary className="hint">Expand to inspect compiled rules</summary>
          <pre className="code-block">
            {JSON.stringify(ability.rules, null, 2)}
          </pre>
        </details>
      </section>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: string;
}): React.JSX.Element {
  return (
    <div className="stat-card">
      <span className="stat-icon">{icon}</span>
      <span className="stat-value">{value}</span>
      <span className="stat-label">{label}</span>
    </div>
  );
}
