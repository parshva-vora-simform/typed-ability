import type { ReactNode } from "react";
import type { ActionsFor, SubjectOf, SubjectsDef } from "../ability/types";
import { useAbility } from "./context";

// ── <Can> component ───────────────────────────────────────────────────────────
//
// Two variants (overloaded):
//   <Can I="update" a="Post" this={post}>{children}</Can>          — boolean children
//   <Can I="update" a="Post" this={post}>{(ok) => ...}</Can>       — render-prop
//
// The `a` prop constrains `I` to that resource's action union via ActionsFor<>.
// The `this` prop is typed to SubjectOf<TSubjects, R>.

// Shared base props
type CanBaseProps<TSubjects extends SubjectsDef, R extends keyof TSubjects> = {
  I: ActionsFor<TSubjects, R>;
  a: R;
  this?: SubjectOf<TSubjects, R>;
  /** Rendered when the check fails. Defaults to nothing. */
  fallback?: ReactNode;
};

// Boolean-children variant
type CanPropsWithChildren<
  TSubjects extends SubjectsDef,
  R extends keyof TSubjects,
> = CanBaseProps<TSubjects, R> & {
  children: ReactNode;
};

// Render-prop variant
type CanPropsWithRenderProp<
  TSubjects extends SubjectsDef,
  R extends keyof TSubjects,
> = CanBaseProps<TSubjects, R> & {
  children: (allowed: boolean) => ReactNode;
};

type CanProps<
  TSubjects extends SubjectsDef,
  R extends keyof TSubjects,
> =
  | CanPropsWithChildren<TSubjects, R>
  | CanPropsWithRenderProp<TSubjects, R>;

export function Can<TSubjects extends SubjectsDef, R extends keyof TSubjects>({
  I: action,
  a: resource,
  this: subject,
  children,
  fallback = null,
}: CanProps<TSubjects, R>): React.JSX.Element | null {
  const ability = useAbility<TSubjects>();
  const allowed = ability.can(action, resource, subject);

  if (typeof children === "function") {
    // Render-prop variant: always render, pass allowed to callback
    return <>{(children as (allowed: boolean) => ReactNode)(allowed)}</>;
  }

  if (!allowed) return fallback !== null ? <>{fallback}</> : null;
  return <>{children}</>;
}

// ── <Cannot> — inverse convenience wrapper ─────────────────────────────────
export function Cannot<
  TSubjects extends SubjectsDef,
  R extends keyof TSubjects,
>({
  I: action,
  a: resource,
  this: subject,
  children,
  fallback = null,
}: CanProps<TSubjects, R>): React.JSX.Element | null {
  const ability = useAbility<TSubjects>();
  const denied = ability.cannot(action, resource, subject);

  if (typeof children === "function") {
    return <>{(children as (denied: boolean) => ReactNode)(denied)}</>;
  }
  if (!denied) return fallback !== null ? <>{fallback}</> : null;
  return <>{children}</>;
}

// ── <PermissionGate> — takes a flat "Resource:action" string ─────────────────
import type { PermissionString } from "../ability/types";

interface PermissionGateProps<TSubjects extends SubjectsDef> {
  permission: PermissionString<TSubjects>;
  children: ReactNode;
  fallback?: ReactNode;
}

export function PermissionGate<TSubjects extends SubjectsDef>({
  permission,
  children,
  fallback = null,
}: PermissionGateProps<TSubjects>): React.JSX.Element | null {
  const ability = useAbility<TSubjects>();
  const granted = ability.permits(permission);
  if (!granted) return fallback !== null ? <>{fallback}</> : null;
  return <>{children}</>;
}
