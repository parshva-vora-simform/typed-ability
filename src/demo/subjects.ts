import { defineAbility } from "../ability";

// ── Domain types ──────────────────────────────────────────────────────────────

export type UserRole = "guest" | "user" | "admin";

export interface User {
  id: string;
  name: string;
  role: UserRole;
}

export interface Post {
  id: string;
  title: string;
  content: string;
  authorId: string;
  published: boolean;
  views: number;
  createdAt: Date;
}

export interface Comment {
  id: string;
  postId: string;
  authorId: string;
  body: string;
  flagged: boolean;
}

export interface Tag {
  id: string;
  name: string;
  createdBy: string;
}

export interface Report {
  id: string;
  targetId: string;
  reportedBy: string;
  resolved: boolean;
}

// ── Subjects map — the single source of truth ─────────────────────────────────
// All resources, their runtime shapes, and their valid action unions live here.
// Everything else (Condition, ActionsFor, PermissionString) is derived from this.

export type AppSubjects = {
  Post: {
    shape: Post;
    actions: "read" | "create" | "update" | "delete" | "publish" | "unpublish";
  };
  Comment: {
    shape: Comment;
    actions: "read" | "create" | "delete" | "flag" | "unflag";
  };
  Tag: {
    shape: Tag;
    actions: "read" | "create" | "delete";
  };
  Report: {
    shape: Report;
    actions: "read" | "create" | "resolve";
  };
};

// The ability definition is created once, shared across the app.
export const ability = defineAbility<AppSubjects>();

// ── Rule builder — called per user on login / role change ─────────────────────
export function buildAbilityFor(user: User) {
  return ability.rules((can, cannot) => {
    // ── GUEST ──────────────────────────────────────────────────────────────
    can("read", "Post", { published: true });
    can("read", "Comment");
    can("read", "Tag");

    if (user.role === "guest") {
      // guests: read-only on published posts only
      return;
    }

    // ── USER ───────────────────────────────────────────────────────────────
    // Can read all posts (including drafts)
    can("read", "Post");
    // Can create
    can("create", "Post");
    can("create", "Comment");
    can("create", "Tag");
    can("create", "Report");
    // Own posts: full control
    can("update", "Post", { authorId: user.id });
    can("delete", "Post", { authorId: user.id });
    can("publish", "Post", { authorId: user.id });
    can("unpublish", "Post", { authorId: user.id });
    // Own comments
    can("delete", "Comment", { authorId: user.id });
    // Reports: read own
    can("read", "Report", { reportedBy: user.id });
    // Flag comments
    can("flag", "Comment");
    // Cannot delete others' posts
    cannot("delete", "Post", { authorId: { $ne: user.id } });
    cannot("update", "Post", { authorId: { $ne: user.id } });

    if (user.role === "admin") {
      // ── ADMIN ─────────────────────────────────────────────────────────────
      // "manage" = all actions on these resources (wildcard)
      can("manage", "Post");
      can("manage", "Comment");
      can("manage", "Tag");
      can("manage", "Report");
    }
  });
}

// ── Metadata for loadPolicy validator ─────────────────────────────────────────
// Maps every resource to its valid actions and shape fields.
// Passed to loadPolicy() so it can validate wire-format policy JSON.
export const subjectMeta: Record<
  keyof AppSubjects,
  { validActions: string[]; validFields: string[] }
> = {
  Post: {
    validActions: ["read", "create", "update", "delete", "publish", "unpublish"],
    validFields: ["id", "title", "content", "authorId", "published", "views", "createdAt"],
  },
  Comment: {
    validActions: ["read", "create", "delete", "flag", "unflag"],
    validFields: ["id", "postId", "authorId", "body", "flagged"],
  },
  Tag: {
    validActions: ["read", "create", "delete"],
    validFields: ["id", "name", "createdBy"],
  },
  Report: {
    validActions: ["read", "create", "resolve"],
    validFields: ["id", "targetId", "reportedBy", "resolved"],
  },
};

// ── Seed data ─────────────────────────────────────────────────────────────────

export const SEED_USERS: User[] = [
  { id: "u1", name: "Alice (Admin)", role: "admin" },
  { id: "u2", name: "Bob (User)", role: "user" },
  { id: "u3", name: "Eve (Guest)", role: "guest" },
];

export const SEED_POSTS: Post[] = [
  {
    id: "p1",
    title: "Getting Started with TypeScript",
    content:
      "TypeScript adds static types to JavaScript. In this post we cover the basics of type annotations, interfaces, and generics.",
    authorId: "u2",
    published: true,
    views: 1240,
    createdAt: new Date("2025-01-10"),
  },
  {
    id: "p2",
    title: "React 19 Deep Dive",
    content:
      "React 19 ships `use()`, `useActionState`, `useFormStatus`, and ref-as-prop. This post explores each API with real examples.",
    authorId: "u2",
    published: true,
    views: 860,
    createdAt: new Date("2025-02-15"),
  },
  {
    id: "p3",
    title: "Draft: Advanced TypedAbility Patterns",
    content: "Work in progress — type-safe ABAC for large teams.",
    authorId: "u2",
    published: false,
    views: 0,
    createdAt: new Date("2025-06-01"),
  },
  {
    id: "p4",
    title: "Admin Guide to TypedAbility",
    content: "How admins configure and extend the permission model.",
    authorId: "u1",
    published: true,
    views: 320,
    createdAt: new Date("2025-03-20"),
  },
];

export const SEED_COMMENTS: Comment[] = [
  {
    id: "c1",
    postId: "p1",
    authorId: "u1",
    body: "Great introduction! The generic examples are really clear.",
    flagged: false,
  },
  {
    id: "c2",
    postId: "p1",
    authorId: "u2",
    body: "Thanks! I'll add more advanced patterns in a follow-up.",
    flagged: false,
  },
  {
    id: "c3",
    postId: "p2",
    authorId: "u2",
    body: "The useActionState API is a game changer for forms.",
    flagged: false,
  },
  {
    id: "c4",
    postId: "p2",
    authorId: "u1",
    body: "Agreed — especially combined with useFormStatus for pending state.",
    flagged: true,
  },
];

export const SEED_TAGS: Tag[] = [
  { id: "t1", name: "TypeScript", createdBy: "u1" },
  { id: "t2", name: "React", createdBy: "u2" },
  { id: "t3", name: "Authorization", createdBy: "u1" },
];

// Sample server policy JSON (loaded via loadPolicy in the demo)
export const SAMPLE_POLICY_JSON: unknown = [
  { kind: "can", action: "read", resource: "Post", condition: { published: true } },
  { kind: "can", action: "read", resource: "Comment" },
  { kind: "can", action: "create", resource: "Report" },
  { kind: "cannot", action: "delete", resource: "Post" },
];
