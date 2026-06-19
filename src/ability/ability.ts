import type {
  AnyRule,
  CanBuilder,
  CannotBuilder,
  CompiledAbility,
  PermissionString,
  SubjectsDef,
  ActionsFor,
  SubjectOf,
} from "./types";
import { evaluate } from "./matcher";

// ── Ability factory ───────────────────────────────────────────────────────────

/**
 * defineAbility<TSubjects>() returns an ability definition object.
 * It is generic over the subjects map so all subsequent types are inferred.
 *
 * Usage:
 *   const ability = defineAbility<{
 *     Post: { shape: Post; actions: "read" | "create" | "update" | "delete" };
 *   }>();
 *   const a = ability.rules((can) => { can("read", "Post"); });
 */
export function defineAbility<TSubjects extends SubjectsDef>(): AbilityDefinition<TSubjects> {
  return new AbilityDefinitionImpl<TSubjects>();
}

interface AbilityDefinition<TSubjects extends SubjectsDef> {
  /** Build a CompiledAbility by declaring rules via the `can`/`cannot` callbacks. */
  rules(
    definer: (
      can: CanBuilder<TSubjects>,
      cannot: CannotBuilder<TSubjects>,
    ) => void,
  ): CompiledAbility<TSubjects>;
}

class AbilityDefinitionImpl<TSubjects extends SubjectsDef>
  implements AbilityDefinition<TSubjects>
{
  rules(
    definer: (
      can: CanBuilder<TSubjects>,
      cannot: CannotBuilder<TSubjects>,
    ) => void,
  ): CompiledAbility<TSubjects> {
    const collected: AnyRule<TSubjects>[] = [];

    const can: CanBuilder<TSubjects> = <R extends keyof TSubjects>(
      action: ActionsFor<TSubjects, R> | "all",
      resource: R,
      condition?: object,
    ) => {
      collected.push({
        kind: "can",
        action,
        resource,
        ...(condition !== undefined ? { condition } : {}),
      } as AnyRule<TSubjects>);
    };

    const cannot: CannotBuilder<TSubjects> = <R extends keyof TSubjects>(
      action: ActionsFor<TSubjects, R> | "all",
      resource: R,
      condition?: object,
    ) => {
      collected.push({
        kind: "cannot",
        action,
        resource,
        ...(condition !== undefined ? { condition } : {}),
      } as AnyRule<TSubjects>);
    };

    definer(can, cannot);

    return new CompiledAbilityImpl<TSubjects>(collected);
  }
}

class CompiledAbilityImpl<TSubjects extends SubjectsDef>
  implements CompiledAbility<TSubjects>
{
  readonly rules: ReadonlyArray<AnyRule<TSubjects>>;

  constructor(rules: AnyRule<TSubjects>[]) {
    this.rules = Object.freeze([...rules]);
  }

  can<R extends keyof TSubjects>(
    action: ActionsFor<TSubjects, R>,
    resource: R,
    subject?: SubjectOf<TSubjects, R>,
  ): boolean {
    return evaluate(this.rules, action as string, resource as string, subject);
  }

  cannot<R extends keyof TSubjects>(
    action: ActionsFor<TSubjects, R>,
    resource: R,
    subject?: SubjectOf<TSubjects, R>,
  ): boolean {
    return !this.can(action, resource, subject);
  }

  permits(permission: PermissionString<TSubjects>): boolean {
    const colonIdx = (permission as string).indexOf(":");
    if (colonIdx === -1) return false;
    const resource = (permission as string).slice(0, colonIdx);
    const action = (permission as string).slice(colonIdx + 1);
    return evaluate(this.rules, action, resource);
  }
}

// ── Re-export a convenience "merge abilities" helper ──────────────────────────
/**
 * Merge multiple compiled abilities into one (union semantics — any `can` grants).
 * Useful for composing role-based + attribute-based rule sets.
 */
export function mergeAbilities<TSubjects extends SubjectsDef>(
  ...abilities: ReadonlyArray<CompiledAbility<TSubjects>>
): CompiledAbility<TSubjects> {
  const merged: AnyRule<TSubjects>[] = abilities.flatMap((a) => [
    ...a.rules,
  ]);
  return new CompiledAbilityImpl<TSubjects>(merged);
}
