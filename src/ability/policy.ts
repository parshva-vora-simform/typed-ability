import type {
  AnyRule,
  PolicyError,
  PolicyResult,
  SubjectsDef,
} from "./types";
import { OPERATOR_TAGS } from "./operators";

// ── loadPolicy — unknown → typed Result ───────────────────────────────────────
// This is the trust boundary: JSON from the wire is `unknown`.
// We validate every field before producing typed rules.

const SPECIAL_ACTIONS = new Set(["manage", "all"]);
const SPECIAL_RESOURCES = new Set(["all"]);

interface KnownSubjectMeta {
  validActions: ReadonlySet<string>;
  validFields: ReadonlySet<string>;
}

/**
 * Parse a policy JSON (from the server or localStorage) into typed rules.
 * Returns { ok: true, rules } or { ok: false, errors }.
 *
 * `knownSubjects` must be the same subjects map used to create the ability —
 * it's passed as a plain object so this function stays tree-shakeable from the
 * type-level subjects definition.
 */
export function loadPolicy<TSubjects extends SubjectsDef>(
  json: unknown,
  knownSubjects: Record<
    string,
    { validActions: readonly string[]; validFields: readonly string[] }
  >,
): PolicyResult<TSubjects> {
  if (!Array.isArray(json)) {
    return {
      ok: false,
      errors: [
        {
          kind: "BadCondition",
          field: "(root)",
          resource: "(root)",
        },
      ],
    };
  }

  const subjectMeta = new Map<string, KnownSubjectMeta>();
  for (const [resource, meta] of Object.entries(knownSubjects)) {
    subjectMeta.set(resource, {
      validActions: new Set(meta.validActions),
      validFields: new Set(meta.validFields),
    });
  }

  const rules: AnyRule<TSubjects>[] = [];
  const errors: PolicyError[] = [];

  for (const item of json as unknown[]) {
    if (typeof item !== "object" || item === null) {
      errors.push({ kind: "BadCondition", field: "(item)", resource: "(unknown)" });
      continue;
    }

    const raw = item as Record<string, unknown>;
    const kind = raw["kind"];
    const action = raw["action"];
    const resource = raw["resource"];

    if (kind !== "can" && kind !== "cannot") {
      errors.push({ kind: "BadCondition", field: "kind", resource: String(resource ?? "(unknown)") });
      continue;
    }
    if (typeof action !== "string") {
      errors.push({ kind: "BadCondition", field: "action", resource: String(resource ?? "(unknown)") });
      continue;
    }
    if (typeof resource !== "string") {
      errors.push({ kind: "BadCondition", field: "resource", resource: "(unknown)" });
      continue;
    }

    // Validate resource
    const isAllResource = SPECIAL_RESOURCES.has(resource);
    const meta = subjectMeta.get(resource);
    if (!isAllResource && meta === undefined) {
      errors.push({ kind: "UnknownResource", resource });
      continue;
    }

    // Validate action
    const isSpecialAction = SPECIAL_ACTIONS.has(action);
    if (!isSpecialAction && meta !== undefined && !meta.validActions.has(action)) {
      errors.push({ kind: "UnknownAction", action, resource });
      continue;
    }

    // Validate condition if present
    const conditionRaw = raw["condition"];
    let condition: Record<string, unknown> | undefined;

    if (conditionRaw !== undefined) {
      if (typeof conditionRaw !== "object" || conditionRaw === null) {
        errors.push({ kind: "BadCondition", field: "condition", resource });
        continue;
      }

      condition = {};
      let conditionValid = true;

      for (const [field, value] of Object.entries(conditionRaw)) {
        // Validate field name against known shape fields
        if (meta !== undefined && !meta.validFields.has(field)) {
          errors.push({ kind: "BadCondition", field, resource });
          conditionValid = false;
          break;
        }

        // Validate operator objects
        if (typeof value === "object" && value !== null) {
          const keys = Object.keys(value);
          const operatorKey = keys.find((k) =>
            (OPERATOR_TAGS as readonly string[]).includes(k),
          );
          if (operatorKey !== undefined) {
            if (!(OPERATOR_TAGS as readonly string[]).includes(operatorKey)) {
              errors.push({ kind: "BadOperator", operator: operatorKey, field });
              conditionValid = false;
              break;
            }
          }
        }

        condition[field] = value;
      }

      if (!conditionValid) continue;
    }

    const rule: AnyRule<TSubjects> = {
      kind,
      action: action as never,
      resource: resource as never,
      ...(condition !== undefined ? { condition: condition as never } : {}),
    };
    rules.push(rule);
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, rules: Object.freeze(rules) };
}
