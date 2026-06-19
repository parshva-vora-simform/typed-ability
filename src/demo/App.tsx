import { useState, useCallback } from "react";
import type { Comment, Post, User } from "./subjects";
import {
  SEED_USERS,
  SEED_POSTS,
  SEED_COMMENTS,
  SEED_TAGS,
  buildAbilityFor,
} from "./subjects";
import { AbilityProvider } from "../react/context";
import { AbilityErrorBoundary } from "../react/ErrorBoundary";
import { BlogPostCard } from "./BlogPost";
import { PostForm } from "./PostForm";
import { AdminPage } from "./AdminPage";
import { PolicyInspector } from "./PolicyInspector";
import { RoleSwitcher } from "./RoleSwitcher";
import type { AppSubjects } from "./subjects";
import { Can } from "../react/Can";
import { useProtect } from "../react/protect";
import type { Report } from "./subjects";

type Page = "blog" | "admin" | "policy";

const INITIAL_REPORTS: Report[] = [
  { id: "r1", targetId: "p3", reportedBy: "u1", resolved: false },
];

export function App(): React.JSX.Element {
  // ── State ─────────────────────────────────────────────────────────────────
  const [currentUser, setCurrentUser] = useState<User>(
    () => SEED_USERS[1] ?? SEED_USERS[0]!,
  );
  const [posts, setPosts] = useState<Post[]>(SEED_POSTS);
  const [comments, setComments] = useState<Comment[]>(SEED_COMMENTS);
  const [reports, setReports] = useState<Report[]>(INITIAL_REPORTS);
  const [editingPost, setEditingPost] = useState<Post | undefined>(undefined);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [page, setPage] = useState<Page>("blog");

  // Rebuild ability whenever the user changes (memoised by useState update)
  const [ability, setAbility] = useState(() => buildAbilityFor(currentUser));

  const switchUser = useCallback((user: User) => {
    setCurrentUser(user);
    setAbility(buildAbilityFor(user));
    setEditingPost(undefined);
    setShowCreateForm(false);
  }, []);

  // ── Handlers ──────────────────────────────────────────────────────────────
  function handleDeletePost(id: string) {
    setPosts((prev) => prev.filter((p) => p.id !== id));
  }

  function handlePublish(id: string, publish: boolean) {
    setPosts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, published: publish } : p)),
    );
  }

  function handleSavePost(data: {
    title: string;
    content: string;
    published: boolean;
  }): string {
    if (editingPost !== undefined) {
      setPosts((prev) =>
        prev.map((p) =>
          p.id === editingPost.id ? { ...p, ...data } : p,
        ),
      );
      setEditingPost(undefined);
      return editingPost.id;
    }
    const newId = `p${Date.now()}`;
    const newPost: Post = {
      id: newId,
      ...data,
      authorId: currentUser.id,
      views: 0,
      createdAt: new Date(),
    };
    setPosts((prev) => [newPost, ...prev]);
    setShowCreateForm(false);
    return newId;
  }

  function handleAddComment(postId: string, body: string) {
    const newComment: Comment = {
      id: `c${Date.now()}`,
      postId,
      authorId: currentUser.id,
      body,
      flagged: false,
    };
    setComments((prev) => [...prev, newComment]);
  }

  function handleDeleteComment(id: string) {
    setComments((prev) => prev.filter((c) => c.id !== id));
  }

  function handleFlagComment(id: string) {
    setComments((prev) =>
      prev.map((c) =>
        c.id === id ? { ...c, flagged: !c.flagged } : c,
      ),
    );
  }

  function handleResolveReport(id: string) {
    setReports((prev) =>
      prev.map((r) => (r.id === id ? { ...r, resolved: true } : r)),
    );
  }

  // ── Show form if editing / creating ───────────────────────────────────────
  const showingForm = editingPost !== undefined || showCreateForm;

  return (
    <AbilityErrorBoundary>
      <AbilityProvider<AppSubjects> ability={ability}>
        <div className="app">
          {/* ── Top nav ───────────────────────────────────────────────────── */}
          <header className="app-header">
            <div className="brand">
              <span className="brand-icon">🔐</span>
              <span className="brand-name">TypedAbility</span>
              <span className="brand-tag">type-safe ABAC</span>
            </div>
            <nav className="app-nav">
              <button
                className={`nav-btn ${page === "blog" ? "nav-active" : ""}`}
                onClick={() => setPage("blog")}
              >
                📝 Blog
              </button>
              <button
                className={`nav-btn ${page === "admin" ? "nav-active" : ""}`}
                onClick={() => setPage("admin")}
              >
                🛡 Admin
              </button>
              <button
                className={`nav-btn ${page === "policy" ? "nav-active" : ""}`}
                onClick={() => setPage("policy")}
              >
                📋 Policy
              </button>
            </nav>
          </header>

          {/* ── Role switcher ─────────────────────────────────────────────── */}
          <RoleSwitcher currentUser={currentUser} onSwitch={switchUser} />

          {/* ── Main content ──────────────────────────────────────────────── */}
          <main className="app-main">
            {page === "blog" && (
              <BlogPage
                posts={posts}
                comments={comments}
                currentUser={currentUser}
                showingForm={showingForm}
                editingPost={editingPost}
                onCreateClick={() => setShowCreateForm(true)}
                onCancelForm={() => {
                  setEditingPost(undefined);
                  setShowCreateForm(false);
                }}
                onEdit={setEditingPost}
                onDelete={handleDeletePost}
                onPublish={handlePublish}
                onSave={handleSavePost}
                onAddComment={handleAddComment}
                onDeleteComment={handleDeleteComment}
                onFlagComment={handleFlagComment}
              />
            )}

            {page === "admin" && (
              <AdminPage
                posts={posts}
                comments={comments}
                tags={SEED_TAGS}
                onDeletePost={handleDeletePost}
                onResolveReport={handleResolveReport}
                reports={reports}
              />
            )}

            {page === "policy" && <PolicyInspector />}
          </main>
        </div>
      </AbilityProvider>
    </AbilityErrorBoundary>
  );
}

// ── Blog page component ────────────────────────────────────────────────────────
interface BlogPageProps {
  posts: Post[];
  comments: Comment[];
  currentUser: User;
  showingForm: boolean;
  editingPost: Post | undefined;
  onCreateClick: () => void;
  onCancelForm: () => void;
  onEdit: (post: Post) => void;
  onDelete: (id: string) => void;
  onPublish: (id: string, pub: boolean) => void;
  onSave: (data: { title: string; content: string; published: boolean }) => string;
  onAddComment: (postId: string, body: string) => void;
  onDeleteComment: (id: string) => void;
  onFlagComment: (id: string) => void;
}

function BlogPage({
  posts,
  comments,
  currentUser,
  showingForm,
  editingPost,
  onCreateClick,
  onCancelForm,
  onEdit,
  onDelete,
  onPublish,
  onSave,
  onAddComment,
  onDeleteComment,
  onFlagComment,
}: BlogPageProps): React.JSX.Element {
  const canAdmin = useProtect<AppSubjects>("Post:manage");

  return (
    <div className="blog-page">
      <div className="blog-toolbar">
        <h1>Blog Posts</h1>
        <div className="toolbar-actions">
          {canAdmin && (
            <span className="badge badge-purple">🛡 Admin Mode</span>
          )}
          <Can<AppSubjects, "Post"> I="create" a="Post">
            <button
              className="btn btn-primary"
              onClick={onCreateClick}
              disabled={showingForm}
            >
              + New Post
            </button>
          </Can>
        </div>
      </div>

      {showingForm && (
        <PostForm
          currentUser={currentUser}
          {...(editingPost !== undefined ? { editingPost } : {})}
          onSave={onSave}
          onCancel={onCancelForm}
        />
      )}

      <div className="posts-list">
        {posts.length === 0 ? (
          <p className="hint">No posts yet.</p>
        ) : (
          posts.map((post) => (
            <BlogPostCard
              key={post.id}
              post={post}
              comments={comments}
              currentUser={currentUser}
              onDelete={onDelete}
              onPublish={onPublish}
              onEdit={onEdit}
              onAddComment={onAddComment}
              onDeleteComment={onDeleteComment}
              onFlagComment={onFlagComment}
            />
          ))
        )}
      </div>
    </div>
  );
}
