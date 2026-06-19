import type { Comment, Post, User } from "./subjects";
import { Can } from "../react/Can";
import type { AppSubjects } from "./subjects";
import { BlogComment } from "./BlogComment";
import { useState, useRef } from "react";

interface BlogPostProps {
  post: Post;
  comments: Comment[];
  currentUser: User;
  onDelete: (postId: string) => void;
  onPublish: (postId: string, publish: boolean) => void;
  onEdit: (post: Post) => void;
  onAddComment: (postId: string, body: string) => void;
  onDeleteComment: (commentId: string) => void;
  onFlagComment: (commentId: string) => void;
}

export function BlogPostCard({
  post,
  comments,
  currentUser,
  onDelete,
  onPublish,
  onEdit,
  onAddComment,
  onDeleteComment,
  onFlagComment,
}: BlogPostProps): React.JSX.Element {
  const [expanded, setExpanded] = useState(false);
  const postComments = comments.filter((c) => c.postId === post.id);

  return (
    <article className="post-card">
      <div className="post-header">
        <div className="post-meta">
          <span className={`badge ${post.published ? "badge-green" : "badge-gray"}`}>
            {post.published ? "Published" : "Draft"}
          </span>
          <span className="post-views">👁 {post.views.toLocaleString()}</span>
        </div>
        <h2 className="post-title">{post.title}</h2>
        <p className="post-content">{post.content}</p>
      </div>

      {/* Action bar — every button gated by <Can> */}
      <div className="post-actions">
        {/* Edit: only if user can update this specific post */}
        <Can<AppSubjects, "Post">
          I="update"
          a="Post"
          this={post}
          fallback={<button className="btn btn-disabled" disabled>Edit</button>}
        >
          <button className="btn btn-secondary" onClick={() => onEdit(post)}>
            ✏️ Edit
          </button>
        </Can>

        {/* Publish / Unpublish toggle */}
        {post.published ? (
          <Can<AppSubjects, "Post">
            I="unpublish"
            a="Post"
            this={post}
            fallback={<button className="btn btn-disabled" disabled>Unpublish</button>}
          >
            <button
              className="btn btn-warning"
              onClick={() => onPublish(post.id, false)}
            >
              📤 Unpublish
            </button>
          </Can>
        ) : (
          <Can<AppSubjects, "Post">
            I="publish"
            a="Post"
            this={post}
            fallback={<button className="btn btn-disabled" disabled>Publish</button>}
          >
            <button
              className="btn btn-success"
              onClick={() => onPublish(post.id, true)}
            >
              🚀 Publish
            </button>
          </Can>
        )}

        {/* Delete: only own posts (or admin via "manage") */}
        <Can<AppSubjects, "Post">
          I="delete"
          a="Post"
          this={post}
          fallback={<button className="btn btn-disabled" disabled>Delete</button>}
        >
          <button
            className="btn btn-danger"
            onClick={() => {
              if (confirm(`Delete "${post.title}"?`)) onDelete(post.id);
            }}
          >
            🗑 Delete
          </button>
        </Can>

        {/* Render-prop variant: show capability hint */}
        <Can<AppSubjects, "Post"> I="manage" a="Post">
          {(isAdmin) =>
            isAdmin ? (
              <span className="badge badge-purple">Admin Controls Active</span>
            ) : null
          }
        </Can>
      </div>

      {/* Comments section */}
      <div className="comments-section">
        <button
          className="btn btn-ghost"
          onClick={() => setExpanded((v) => !v)}
        >
          💬 {postComments.length} comment{postComments.length !== 1 ? "s" : ""}{" "}
          {expanded ? "▲" : "▼"}
        </button>

        {expanded && (
          <div className="comments-list">
            {postComments.map((comment) => (
              <BlogComment
                key={comment.id}
                comment={comment}
                currentUser={currentUser}
                onDelete={onDeleteComment}
                onFlag={onFlagComment}
              />
            ))}
            <AddCommentForm postId={post.id} onAdd={onAddComment} />
          </div>
        )}
      </div>
    </article>
  );
}

// ── Ref-as-prop input (React 19 — no forwardRef) ──────────────────────────────
interface CommentInputProps {
  ref?: React.Ref<HTMLTextAreaElement>;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  disabled?: boolean;
}

// React 19: ref is just a regular prop — no forwardRef wrapper needed
function CommentInput({
  ref,
  value,
  onChange,
  placeholder,
  disabled,
}: CommentInputProps): React.JSX.Element {
  return (
    <textarea
      ref={ref}
      className="comment-input"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder ?? "Write a comment…"}
      rows={2}
      disabled={disabled}
    />
  );
}

function AddCommentForm({
  postId,
  onAdd,
}: {
  postId: string;
  onAdd: (postId: string, body: string) => void;
}): React.JSX.Element {
  const [body, setBody] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    onAdd(postId, body.trim());
    setBody("");
    inputRef.current?.focus();
  }

  return (
    <Can<AppSubjects, "Comment">
      I="create"
      a="Comment"
      fallback={
        <p className="hint">Sign in as a user or admin to add comments.</p>
      }
    >
      <form className="add-comment-form" onSubmit={handleSubmit}>
        <CommentInput
          ref={inputRef}
          value={body}
          onChange={setBody}
          placeholder="Add a comment…"
        />
        <button className="btn btn-primary btn-sm" type="submit" disabled={!body.trim()}>
          Post
        </button>
      </form>
    </Can>
  );
}
