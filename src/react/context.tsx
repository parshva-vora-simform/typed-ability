import {
  createContext,
  use,
  useMemo,
  type ReactNode,
} from "react";
import type { CompiledAbility, SubjectsDef } from "../ability/types";

// ── AbilityContext ────────────────────────────────────────────────────────────
// We use a generic-erased base type for the context value so it can be stored
// in a non-generic React context. The typed API is restored at the hook boundary.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyAbility = CompiledAbility<any>;

const AbilityContext = createContext<AnyAbility | null>(null);

// ── AbilityProvider ───────────────────────────────────────────────────────────
interface AbilityProviderProps<TSubjects extends SubjectsDef> {
  ability: CompiledAbility<TSubjects>;
  children: ReactNode;
}

export function AbilityProvider<TSubjects extends SubjectsDef>({
  ability,
  children,
}: AbilityProviderProps<TSubjects>): React.JSX.Element {
  return (
    <AbilityContext value={ability as AnyAbility}>{children}</AbilityContext>
  );
}

// ── useAbility ────────────────────────────────────────────────────────────────
// React 19: `use(context)` replaces `useContext`. Works inside Suspense boundaries
// and Server Components (future-proof). The generic T parameter restores full typing.
export function useAbility<TSubjects extends SubjectsDef>(): CompiledAbility<TSubjects> {
  // `use` is the React 19 way to consume context — works inside conditionals too
  const ability = use(AbilityContext);
  if (ability === null) {
    throw new Error(
      "[TypedAbility] useAbility must be used inside <AbilityProvider>.",
    );
  }
  return ability as CompiledAbility<TSubjects>;
}

// ── useCan ────────────────────────────────────────────────────────────────────
import type { ActionsFor, SubjectOf } from "../ability/types";

/**
 * Hook returning a boolean: can the current user perform `action` on `resource`?
 * All three type params are inferred — no explicit annotations needed at call sites.
 *
 * Example:
 *   const canEdit = useCan("update", "Post", post);
 */
export function useCan<
  TSubjects extends SubjectsDef,
  R extends keyof TSubjects,
>(
  action: ActionsFor<TSubjects, R>,
  resource: R,
  subject?: SubjectOf<TSubjects, R>,
): boolean {
  const ability = useAbility<TSubjects>();
  return useMemo(
    () => ability.can(action, resource, subject),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ability, action, resource, JSON.stringify(subject)],
  );
}
