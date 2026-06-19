import type { Comment, User } from "./subjects";
import { Can } from "../react/Can";
import type { AppSubjects } from "./subjects";

interface BlogCommentProps {
  comment: Comment;
  currentUser: User;
  onDelete: (commentId: string) => void;
  onFlag: (commentId: string) => void;
}

export function BlogComment({
  comment,
  currentUser: _currentUser,
  onDelete,
  onFlag,
}: BlogCommentProps): React.JSX.Element {
  return (
    <div className={`comment ${comment.flagged ? "comment-flagged" : ""}`}>
      {comment.flagged && (
        <span className="badge badge-orange">⚑ Flagged</span>
      )}
      <p className="comment-body">{comment.body}</p>
      <div className="comment-actions">
        {/* Delete: own comment OR admin via "manage" */}
        <Can<AppSubjects, "Comment"> I="delete" a="Comment" this={comment}>
          <button
            className="btn btn-danger btn-xs"
            onClick={() => onDelete(comment.id)}
          >
            🗑 Delete
          </button>
        </Can>

        {/* Flag: any user can flag (but only if not already flagged) */}
        {!comment.flagged && (
          <Can<AppSubjects, "Comment"> I="flag" a="Comment">
            <button
              className="btn btn-warning btn-xs"
              onClick={() => onFlag(comment.id)}
            >
              ⚑ Flag
            </button>
          </Can>
        )}

        {/* Unflag: admin only */}
        {comment.flagged && (
          <Can<AppSubjects, "Comment"> I="unflag" a="Comment">
            <button
              className="btn btn-secondary btn-xs"
              onClick={() => onFlag(comment.id)}
            >
              ✓ Unflag
            </button>
          </Can>
        )}
      </div>
    </div>
  );
}
