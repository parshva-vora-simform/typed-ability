// ============================================================
// types.test-d.ts — compile-time type assertions for TypedAbility
// All assertions must pass with zero runtime output.
// Add this file to CI: `tsc --noEmit` must succeed.
// ============================================================
import type {
  ActionsFor,
  Condition,
  OperatorMatcher,
  PermissionString,
  SubjectOf,
  SubjectsDef,
} from "./ability/types";
import type { AppSubjects } from "./demo/subjects";

// ── Test harness ──────────────────────────────────────────────────────────────
// Expect<true> errors unless T is exactly `true`, making failures visible.
type Expect<T extends true> = T;
// Equal<A,B> produces `true` iff A and B are exactly the same type.
type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;

// ── 1. ActionsFor<R> correctness ──────────────────────────────────────────────
type _Test_PostActions = Expect<
  Equal<
    ActionsFor<AppSubjects, "Post">,
    "read" | "create" | "update" | "delete" | "publish" | "unpublish" | "manage"
  >
>;

type _Test_CommentActions = Expect<
  Equal<
    ActionsFor<AppSubjects, "Comment">,
    "read" | "create" | "delete" | "flag" | "unflag" | "manage"
  >
>;

// ── 2. SubjectOf<R> correctness ───────────────────────────────────────────────
import type { Post, Comment } from "./demo/subjects";

type _Test_PostShape = Expect<Equal<SubjectOf<AppSubjects, "Post">, Post>>;
type _Test_CommentShape = Expect<Equal<SubjectOf<AppSubjects, "Comment">, Comment>>;

// ── 3. PermissionString is exhaustive ────────────────────────────────────────
// Verify a few members are in the union; checking ALL would be tedious but
// the type-level mapped-type construction guarantees exhaustiveness.
type _PS = PermissionString<AppSubjects>;
type _Test_PS_PostRead = Expect<Equal<"Post:read" extends _PS ? true : false, true>>;
type _Test_PS_PostManage = Expect<Equal<"Post:manage" extends _PS ? true : false, true>>;
type _Test_PS_CommentDelete = Expect<Equal<"Comment:delete" extends _PS ? true : false, true>>;
// Unknown resource:action must NOT be in the union
type _Test_PS_Widget = Expect<Equal<"Widget:read" extends _PS ? true : false, false>>;
type _Test_PS_BadAction = Expect<Equal<"Post:frobnicate" extends _PS ? true : false, false>>;

// ── 4. Condition<Post> — field constraints ────────────────────────────────────
// Valid conditions (must compile)
type _ValidCond1 = Condition<Post>;

// The key constraint: mapped over keyof Post, so unknown fields are forbidden.
// We verify by confirming a valid field IS in the mapped type.
type _Test_PostCondHasAuthorId = Expect<
  Equal<"authorId" extends keyof Condition<Post> ? true : false, true>
>;
type _Test_PostCondHasPublished = Expect<
  Equal<"published" extends keyof Condition<Post> ? true : false, true>
>;
// A field not on Post should NOT be in the mapped type
type _Test_PostCondNoSvere = Expect<
  Equal<"sverestatus" extends keyof Condition<Post> ? true : false, false>
>;

// ── 5. OperatorMatcher field-type constraints ─────────────────────────────────
// $gt IS available on number (Post.views: number)
type _ViewsOp = OperatorMatcher<number>;
type _Test_ViewsGt = Expect<Equal<{ $gt: number } extends _ViewsOp ? true : false, true>>;
type _Test_ViewsLt = Expect<Equal<{ $lt: number } extends _ViewsOp ? true : false, true>>;

// $gt should NOT be available on string (Post.title: string)
type _TitleOp = OperatorMatcher<string>;
// $gt on string resolves to `never` branch → { $gt: string } is NOT assignable
type _Test_TitleNoGt = Expect<Equal<{ $gt: string } extends _TitleOp ? true : false, false>>;

// $eq / $ne / $in work on any type
type _Test_TitleEq = Expect<Equal<{ $eq: string } extends _TitleOp ? true : false, true>>;
type _Test_TitleNe = Expect<Equal<{ $ne: string } extends _TitleOp ? true : false, true>>;
type _Test_TitleIn = Expect<Equal<{ $in: readonly string[] } extends _TitleOp ? true : false, true>>;

// $in value must be the correct array type — $in: number[] on string field errors
type _Test_TitleInWrongType = Expect<
  Equal<{ $in: readonly number[] } extends _TitleOp ? true : false, false>
>;

// ── 6. ActionsFor only for known resources ────────────────────────────────────
// "Post" is known → resolves to the union
type _Test_KnownResource = Expect<
  Equal<ActionsFor<AppSubjects, "Post"> extends string ? true : false, true>
>;

// ── 7. Custom subjects map — independent of AppSubjects ───────────────────────
type MinimalSubjects = {
  Widget: { shape: { id: string; ownerId: string }; actions: "view" | "edit" };
};

type _Test_WidgetActions = Expect<
  Equal<ActionsFor<MinimalSubjects, "Widget">, "view" | "edit" | "manage">
>;

type _Test_WidgetCond = Expect<
  Equal<"ownerId" extends keyof Condition<{ id: string; ownerId: string }> ? true : false, true>
>;

type _Test_WidgetBadField = Expect<
  Equal<"color" extends keyof Condition<{ id: string; ownerId: string }> ? true : false, false>
>;

// ── 8. PermissionString template literals ─────────────────────────────────────
type WidgetPS = PermissionString<MinimalSubjects>;
type _Test_WidgetView = Expect<Equal<"Widget:view" extends WidgetPS ? true : false, true>>;
type _Test_WidgetManage = Expect<Equal<"Widget:manage" extends WidgetPS ? true : false, true>>;
type _Test_WidgetDelete = Expect<Equal<"Widget:delete" extends WidgetPS ? true : false, false>>;

// ── 9. SubjectsDef constraint ─────────────────────────────────────────────────
// A valid SubjectsDef must have shape and actions for every key.
type _ValidDef = MinimalSubjects extends SubjectsDef ? true : false;
type _Test_ValidDef = Expect<Equal<_ValidDef, true>>;

// ── Dummy export to prevent "unused" errors ────────────────────────────────────
export type {
  _Test_PostActions,
  _Test_CommentActions,
  _Test_PostShape,
  _Test_CommentShape,
  _Test_PS_PostRead,
  _Test_PS_PostManage,
  _Test_PS_CommentDelete,
  _Test_PS_Widget,
  _Test_PS_BadAction,
  _Test_PostCondHasAuthorId,
  _Test_PostCondHasPublished,
  _Test_PostCondNoSvere,
  _Test_ViewsGt,
  _Test_ViewsLt,
  _Test_TitleNoGt,
  _Test_TitleEq,
  _Test_TitleNe,
  _Test_TitleIn,
  _Test_TitleInWrongType,
  _Test_KnownResource,
  _Test_WidgetActions,
  _Test_WidgetCond,
  _Test_WidgetBadField,
  _Test_WidgetView,
  _Test_WidgetManage,
  _Test_WidgetDelete,
  _Test_ValidDef,
};
