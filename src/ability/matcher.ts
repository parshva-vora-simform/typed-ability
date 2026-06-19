import type { AnyRule, Condition, SubjectsDef } from "./types";
import {
  evaluateOperator,
  getOperator,
  isOperatorObject,
} from "./operators";

/**
 * Test a Condition object against a runtime subject.
 * - Plain value → strict equality.
 * - Operator object → dispatched to evaluateOperator.
 * - Missing/undefined condition key → always passes (Partial semantics).
 */
function matchCondition(
  condition: Condition<Record<string, unknown>>,
  subject: Record<string, unknown>,
): boolean {
  for (const key of Object.keys(condition) as Array<string>) {
    // exactOptionalPropertyTypes: value is T | OperatorMatcher<T>, never explicit undefined
    const condValue = (condition as Record<string, unknown>)[key];
    if (condValue === undefined) continue;

    const fieldValue = subject[key];

    if (isOperatorObject(condValue)) {
      const op = getOperator(condValue);
      if (op === undefined) return false;
      const opValue = (condValue as Record<string, unknown>)[op];
      if (!evaluateOperator(op, fieldValue, opValue)) return false;
    } else {
      if (fieldValue !== condValue) return false;
    }
  }
  return true;
}

/** Determine whether a rule's resource/action axes match a check. */
function ruleAxisMatches(
  rule: AnyRule<SubjectsDef>,
  action: string,
  resource: string,
): boolean {
  const resourceMatch =
    rule.resource === "all" || rule.resource === resource;
  if (!resourceMatch) return false;

  const actionMatch =
    rule.action === "all" ||
    rule.action === "manage" ||
    rule.action === action;
  return actionMatch;
}

/**
 * Evaluate the full rule list for a given (action, resource, subject?) triple.
 *
 * Algorithm:
 *  - Iterate rules in declaration order.
 *  - Skip rules whose resource/action axes don't match.
 *  - If condition is present but no subject provided → rule is skipped
 *    (subject-level restriction can't be evaluated without a subject).
 *  - A matching `cannot` rule is an immediate hard deny.
 *  - A matching `can` rule sets the permission to true (last-write wins,
 *    but `cannot` always beats `can` once triggered).
 *
 * This gives CASL-like semantics: "cannot" rules are absolute vetoes.
 */
export function evaluate<TSubjects extends SubjectsDef>(
  rules: ReadonlyArray<AnyRule<TSubjects>>,
  action: string,
  resource: string,
  subject?: unknown,
): boolean {
  let allowed = false;

  for (const rule of rules as ReadonlyArray<AnyRule<SubjectsDef>>) {
    if (!ruleAxisMatches(rule, action, resource)) continue;

    if (rule.condition !== undefined) {
      if (subject === undefined) continue; // conditional rule, no subject → skip
      const matches = matchCondition(
        rule.condition as Condition<Record<string, unknown>>,
        subject as Record<string, unknown>,
      );
      if (!matches) continue;
    }

    if (rule.kind === "cannot") return false; // immediate hard deny
    allowed = true;
  }

  return allowed;
}

/** Check if the user has at least one `can` rule for this action/resource at all. */
export function hasAnyRule<TSubjects extends SubjectsDef>(
  rules: ReadonlyArray<AnyRule<TSubjects>>,
  action: string,
  resource: string,
): boolean {
  for (const rule of rules as ReadonlyArray<AnyRule<SubjectsDef>>) {
    if (rule.kind === "can" && ruleAxisMatches(rule, action, resource)) {
      return true;
    }
  }
  return false;
}
