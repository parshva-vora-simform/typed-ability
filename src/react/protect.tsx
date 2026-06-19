import type { ComponentType, ReactNode } from "react";
import type { PermissionString, SubjectsDef } from "../ability/types";
import { useAbility } from "./context";

// ── protect() HOC / route guard ───────────────────────────────────────────────
//
// Usage:
//   const AdminRoute = protect<AppSubjects>("Post:manage")(AdminPage);
//
// The permission string is constrained to PermissionString<TSubjects> so
// invalid strings ("Foo:bar" for an unknown resource) are type errors.

export function protect<TSubjects extends SubjectsDef>(
  permission: PermissionString<TSubjects>,
  Fallback?: ComponentType | null,
) {
  return function wrap<P extends object>(
    Component: ComponentType<P>,
  ): ComponentType<P> {
    function ProtectedComponent(props: P): React.JSX.Element | null {
      const ability = useAbility<TSubjects>();
      const granted = ability.permits(permission);

      if (!granted) {
        if (Fallback !== undefined && Fallback !== null) {
          return <Fallback />;
        }
        return <UnauthorizedFallback permission={permission as string} />;
      }

      return <Component {...props} />;
    }

    ProtectedComponent.displayName = `Protected(${Component.displayName ?? Component.name})`;
    return ProtectedComponent;
  };
}

// ── useProtect hook — for inline protection without HOC ──────────────────────
export function useProtect<TSubjects extends SubjectsDef>(
  permission: PermissionString<TSubjects>,
): boolean {
  const ability = useAbility<TSubjects>();
  return ability.permits(permission);
}

// ── Default unauthorized fallback UI ─────────────────────────────────────────
function UnauthorizedFallback({ permission }: { permission: string }): React.JSX.Element {
  return (
    <div className="unauthorized">
      <div className="unauthorized-icon">🔒</div>
      <h2>Access Denied</h2>
      <p>
        You don't have permission to access this area.
        <br />
        <span className="permission-hint">Required: {permission}</span>
      </p>
    </div>
  );
}

// ── Polymorphic "as" guarded component ─────────────────────────────────────────
// A generic component that can render as any element, guarded by an ability.
// `as` prop changes the rendered element type — extra props are typed to match.
type PolymorphicAs = keyof React.JSX.IntrinsicElements | ComponentType;

type PolymorphicProps<TAs extends PolymorphicAs, TSubjects extends SubjectsDef> = {
  as?: TAs;
  permission: PermissionString<TSubjects>;
  children?: ReactNode;
  fallback?: ReactNode;
} & (TAs extends keyof React.JSX.IntrinsicElements
  ? React.JSX.IntrinsicElements[TAs]
  : TAs extends ComponentType<infer P>
    ? P
    : Record<string, never>);

export function GuardedElement<
  TAs extends PolymorphicAs,
  TSubjects extends SubjectsDef,
>({
  as: Tag = "div" as TAs,
  permission,
  children,
  fallback = null,
  ...rest
}: PolymorphicProps<TAs, TSubjects>): React.JSX.Element | null {
  const ability = useAbility<TSubjects>();
  const granted = ability.permits(permission);

  if (!granted) return fallback !== null ? <>{fallback}</> : null;

  const Component = Tag as ComponentType<Record<string, unknown>>;
  return <Component {...(rest as Record<string, unknown>)}>{children}</Component>;
}
