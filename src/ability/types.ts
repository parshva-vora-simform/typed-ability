// ============================================================
// ability/types.ts — the complete type core of TypedAbility
// ============================================================

// ── 1. Subjects map (single source of truth) ─────────────────────────────────
export type SubjectsDef = Record<string, { shape: object; actions: string }>;

// ── 2. Conditional helpers ────────────────────────────────────────────────────

// ActionsFor uses a conditional `infer` instead of a plain indexed lookup so
// TypeScript evaluates it distributively (per-resource), avoiding union collapse
// and keeping the "manage" wildcard cleanly separate from declared actions.
export type ActionsFor<
  TSubjects extends SubjectsDef,
  R extends keyof TSubjects,
> = TSubjects[R] extends { actions: infer A extends string } ? A | "manage" : never;

// SubjectOf extracts the runtime shape for a given resource name.
export type SubjectOf<
  TSubjects extends SubjectsDef,
  R extends keyof TSubjects,
> = TSubjects[R] extends { shape: infer S } ? S : never;

// ── 3. OperatorMatcher — conditional on field type ────────────────────────────
// The conditional `T extends number | Date` limits $gt/$lt/$gte/$lte to numeric
// and date fields. Passing { $gt: 5 } on a string field is a type error because
// the conditional branch resolves to `never` for non-numeric T.
export type OperatorMatcher<T> =
  | { readonly $eq: T }
  | { readonly $ne: T }
  | { readonly $in: readonly T[] }
  | { readonly $nin: readonly T[] }
  | { readonly $exists: boolean }
  | (T extends number | Date
      ?
          | { readonly $gt: T }
          | { readonly $lt: T }
          | { readonly $gte: T }
          | { readonly $lte: T }
      : never);

// ── 4. Condition<Shape> ───────────────────────────────────────────────────────
// Mapped over `keyof Shape` so unknown field names are type errors.
// Each field accepts its plain value OR an OperatorMatcher.
// Partial makes all fields optional so you only specify what you care about.
export type Condition<Shape> = Partial<{
  readonly [K in keyof Shape]: Shape[K] | OperatorMatcher<Shape[K]>;
}>;

// ── 5. Template-literal permission strings ────────────────────────────────────
// Produces the cross-product "Resource:action" union at the type level.
// The mapped-type-then-indexed-union pattern distributes over every resource.
export type PermissionString<TSubjects extends SubjectsDef> = {
  [R in keyof TSubjects & string]: `${R}:${TSubjects[R]["actions"] | "manage"}`;
}[keyof TSubjects & string];

// Parse a permission string back to { resource, action } at the type level.
// Used internally by protect() to constrain its argument without separate params.
export type ParsePermission<
  TSubjects extends SubjectsDef,
  PS extends string,
> = PS extends `${infer R extends keyof TSubjects & string}:${infer A}`
  ? { resource: R; action: A }
  : never;

// ── 6. Rule types — discriminated union on "kind" ─────────────────────────────
export type CanRule<
  TSubjects extends SubjectsDef,
  R extends keyof TSubjects,
> = {
  readonly kind: "can";
  readonly action: ActionsFor<TSubjects, R> | "all";
  readonly resource: R | "all";
  readonly condition?: Condition<SubjectOf<TSubjects, R>>;
};

export type CannotRule<
  TSubjects extends SubjectsDef,
  R extends keyof TSubjects,
> = {
  readonly kind: "cannot";
  readonly action: ActionsFor<TSubjects, R> | "all";
  readonly resource: R | "all";
  readonly condition?: Condition<SubjectOf<TSubjects, R>>;
};

export type Rule<
  TSubjects extends SubjectsDef,
  R extends keyof TSubjects,
> = CanRule<TSubjects, R> | CannotRule<TSubjects, R>;

// Distributes over all resources to produce the full rule union.
export type AnyRule<TSubjects extends SubjectsDef> = {
  [R in keyof TSubjects]: Rule<TSubjects, R>;
}[keyof TSubjects];

// ── 7. Builder callbacks (used inside ability.rules()) ────────────────────────
// R is inferred from the resource argument, which then constrains both
// the action (ActionsFor<TSubjects,R>) and the condition (Condition<SubjectOf<...>>).
export type CanBuilder<TSubjects extends SubjectsDef> = <
  R extends keyof TSubjects,
>(
  action: ActionsFor<TSubjects, R> | "all",
  resource: R,
  condition?: Condition<SubjectOf<TSubjects, R>>,
) => void;

export type CannotBuilder<TSubjects extends SubjectsDef> = <
  R extends keyof TSubjects,
>(
  action: ActionsFor<TSubjects, R> | "all",
  resource: R,
  condition?: Condition<SubjectOf<TSubjects, R>>,
) => void;

// ── 8. CompiledAbility — returned by buildFor() ───────────────────────────────
export interface CompiledAbility<TSubjects extends SubjectsDef> {
  can<R extends keyof TSubjects>(
    action: ActionsFor<TSubjects, R>,
    resource: R,
    subject?: SubjectOf<TSubjects, R>,
  ): boolean;
  cannot<R extends keyof TSubjects>(
    action: ActionsFor<TSubjects, R>,
    resource: R,
    subject?: SubjectOf<TSubjects, R>,
  ): boolean;
  /** Check by a single "Resource:action" permission string. */
  permits(permission: PermissionString<TSubjects>): boolean;
  readonly rules: ReadonlyArray<AnyRule<TSubjects>>;
}

// ── 9. Policy validation (loadPolicy) ────────────────────────────────────────
export type UnknownResourceError = {
  readonly kind: "UnknownResource";
  readonly resource: string;
};
export type UnknownActionError = {
  readonly kind: "UnknownAction";
  readonly action: string;
  readonly resource: string;
};
export type BadConditionError = {
  readonly kind: "BadCondition";
  readonly field: string;
  readonly resource: string;
};
export type BadOperatorError = {
  readonly kind: "BadOperator";
  readonly operator: string;
  readonly field: string;
};

export type PolicyError =
  | UnknownResourceError
  | UnknownActionError
  | BadConditionError
  | BadOperatorError;

export type PolicyResult<TSubjects extends SubjectsDef> =
  | { readonly ok: true; readonly rules: ReadonlyArray<AnyRule<TSubjects>> }
  | { readonly ok: false; readonly errors: ReadonlyArray<PolicyError> };

// ── 10. Operator tag (discriminant for runtime exhaustive switch) ─────────────
export type OperatorTag =
  | "$eq"
  | "$ne"
  | "$in"
  | "$nin"
  | "$exists"
  | "$gt"
  | "$lt"
  | "$gte"
  | "$lte";

// ── 11. Extra utility helpers used across the codebase ────────────────────────
// Freeze an ability so no mutations are possible after creation.
export type ReadonlyAbility<TSubjects extends SubjectsDef> = Readonly<
  CompiledAbility<TSubjects>
>;

// Extract only resources that support a given action (used for introspection UI).
export type ResourcesSupportingAction<
  TSubjects extends SubjectsDef,
  A extends string,
> = {
  [R in keyof TSubjects]: A extends ActionsFor<TSubjects, R> ? R : never;
}[keyof TSubjects];

// Produce a union of all concrete actions across all resources (excludes "manage").
export type AllActions<TSubjects extends SubjectsDef> =
  TSubjects[keyof TSubjects]["actions"];
