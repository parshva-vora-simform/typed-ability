import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { Post, User } from "./subjects";
import { useAbility } from "../react/context";
import type { AppSubjects } from "./subjects";

// ── React 19 form with useActionState + useFormStatus ─────────────────────────

type FormState =
  | { status: "idle" }
  | { status: "success"; postId: string }
  | { status: "error"; message: string }
  | { status: "unauthorized" };

interface PostFormProps {
  currentUser: User;
  editingPost?: Post;
  onSave: (data: {
    title: string;
    content: string;
    published: boolean;
  }) => string; // returns new post id
  onCancel: () => void;
}

export function PostForm({
  currentUser,
  editingPost,
  onSave,
  onCancel,
}: PostFormProps): React.JSX.Element {
  const ability = useAbility<AppSubjects>();
  const isEditing = editingPost !== undefined;

  // Check permission before even rendering the form
  const canAct = isEditing
    ? ability.can("update", "Post", editingPost)
    : ability.can("create", "Post");

  // React 19 useActionState: manages form state + pending across submissions
  const [state, formAction] = useActionState<FormState, FormData>(
    (_prev: FormState, data: FormData): FormState => {
      // Re-check ability at submit time (defense in depth)
      const stillCanAct = isEditing
        ? ability.can("update", "Post", editingPost)
        : ability.can("create", "Post");

      if (!stillCanAct) return { status: "unauthorized" };

      const title = data.get("title");
      const content = data.get("content");
      const published = data.get("published") === "on";

      if (typeof title !== "string" || title.trim() === "") {
        return { status: "error", message: "Title is required." };
      }
      if (typeof content !== "string" || content.trim() === "") {
        return { status: "error", message: "Content is required." };
      }

      const postId = onSave({
        title: title.trim(),
        content: content.trim(),
        published,
      });
      return { status: "success", postId };
    },
    { status: "idle" },
  );

  if (!canAct) {
    return (
      <div className="form-card unauthorized">
        <p>🔒 You don't have permission to {isEditing ? "edit" : "create"} posts.</p>
        <button className="btn btn-secondary" onClick={onCancel}>
          Close
        </button>
      </div>
    );
  }

  if (state.status === "success") {
    return (
      <div className="form-card success">
        <p>
          ✅ Post {isEditing ? "updated" : "created"} successfully (id:{" "}
          {state.postId})
        </p>
        <button className="btn btn-primary" onClick={onCancel}>
          Back to posts
        </button>
      </div>
    );
  }

  return (
    <div className="form-card">
      <h2>{isEditing ? `Edit: ${editingPost?.title ?? ""}` : "Create New Post"}</h2>
      <p className="hint">
        Logged in as <strong>{currentUser.name}</strong>
      </p>

      {state.status === "error" && (
        <div className="form-error">⚠️ {state.message}</div>
      )}
      {state.status === "unauthorized" && (
        <div className="form-error">🔒 Permission denied.</div>
      )}

      <form action={formAction} className="post-form">
        <label className="form-label">
          Title
          <input
            name="title"
            className="form-input"
            defaultValue={editingPost?.title}
            placeholder="Post title…"
            required
          />
        </label>

        <label className="form-label">
          Content
          <textarea
            name="content"
            className="form-input"
            rows={5}
            defaultValue={editingPost?.content}
            placeholder="Write your post…"
            required
          />
        </label>

        {/* Publish checkbox only visible to users who can publish */}
        {ability.can("publish", "Post", editingPost) && (
          <label className="form-checkbox">
            <input
              type="checkbox"
              name="published"
              defaultChecked={editingPost?.published ?? false}
            />
            <span>Publish immediately</span>
          </label>
        )}

        <div className="form-actions">
          <SubmitButton label={isEditing ? "Save Changes" : "Create Post"} />
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}

// ── SubmitButton uses useFormStatus (React 19) ────────────────────────────────
// Must be a separate component so useFormStatus can read the parent <form>'s state.
function SubmitButton({ label }: { label: string }): React.JSX.Element {
  const { pending } = useFormStatus();
  return (
    <button className="btn btn-primary" type="submit" disabled={pending}>
      {pending ? "Saving…" : label}
    </button>
  );
}
