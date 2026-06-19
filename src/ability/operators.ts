import type { OperatorTag } from "./types";

export const OPERATOR_TAGS: ReadonlyArray<OperatorTag> = [
  "$eq",
  "$ne",
  "$in",
  "$nin",
  "$exists",
  "$gt",
  "$lt",
  "$gte",
  "$lte",
] as const;

/** Type guard: is this value an operator-object (has at least one $-key)? */
export function isOperatorObject(
  value: unknown,
): value is Partial<Record<OperatorTag, unknown>> {
  if (typeof value !== "object" || value === null) return false;
  const keys = Object.keys(value);
  return keys.some((k) => (OPERATOR_TAGS as ReadonlyArray<string>).includes(k));
}

/** Extract the operator tag present in a matcher object. */
export function getOperator(obj: object): OperatorTag | undefined {
  for (const tag of OPERATOR_TAGS) {
    if (tag in obj) return tag;
  }
  return undefined;
}

/**
 * Evaluate a single operator against a field value.
 * The exhaustive switch + `never` default is the compile-time guarantee
 * that every operator in OperatorTag is handled — add a new tag and
 * TypeScript will error until you add a matching case.
 */
export function evaluateOperator(
  operator: OperatorTag,
  fieldValue: unknown,
  operatorValue: unknown,
): boolean {
  switch (operator) {
    case "$eq":
      return fieldValue === operatorValue;

    case "$ne":
      return fieldValue !== operatorValue;

    case "$in":
      return (
        Array.isArray(operatorValue) &&
        (operatorValue as unknown[]).includes(fieldValue)
      );

    case "$nin":
      return (
        Array.isArray(operatorValue) &&
        !(operatorValue as unknown[]).includes(fieldValue)
      );

    case "$exists":
      return operatorValue === true
        ? fieldValue !== undefined && fieldValue !== null
        : fieldValue === undefined || fieldValue === null;

    case "$gt":
      return (
        (typeof fieldValue === "number" || fieldValue instanceof Date) &&
        (typeof operatorValue === "number" || operatorValue instanceof Date) &&
        fieldValue > operatorValue
      );

    case "$lt":
      return (
        (typeof fieldValue === "number" || fieldValue instanceof Date) &&
        (typeof operatorValue === "number" || operatorValue instanceof Date) &&
        fieldValue < operatorValue
      );

    case "$gte":
      return (
        (typeof fieldValue === "number" || fieldValue instanceof Date) &&
        (typeof operatorValue === "number" || operatorValue instanceof Date) &&
        fieldValue >= operatorValue
      );

    case "$lte":
      return (
        (typeof fieldValue === "number" || fieldValue instanceof Date) &&
        (typeof operatorValue === "number" || operatorValue instanceof Date) &&
        fieldValue <= operatorValue
      );

    default: {
      // Exhaustiveness check — `operator` is `never` here.
      // If you add a new OperatorTag and forget this switch, TS errors here.
      const _exhaustive: never = operator;
      if (import.meta.env.DEV) {
        console.warn("[TypedAbility] unhandled operator:", _exhaustive);
      }
      return false;
    }
  }
}
