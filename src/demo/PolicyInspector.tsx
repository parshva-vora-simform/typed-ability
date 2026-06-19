import { useState } from "react";
import { loadPolicy } from "../ability";
import type { AppSubjects } from "./subjects";
import { subjectMeta, SAMPLE_POLICY_JSON } from "./subjects";
import type { PolicyError } from "../ability/types";

// ── loadPolicy demo — shows unknown → typed Result validation ──────────────────

export function PolicyInspector(): React.JSX.Element {
  const [raw, setRaw] = useState(
    () => JSON.stringify(SAMPLE_POLICY_JSON, null, 2),
  );
  const [result, setResult] = useState<ReturnType<
    typeof loadPolicy<AppSubjects>
  > | null>(null);

  function parse() {
    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      setResult({
        ok: false,
        errors: [{ kind: "BadCondition", field: "(JSON parse)", resource: "(root)" }],
      });
      return;
    }
    setResult(loadPolicy<AppSubjects>(json, subjectMeta));
  }

  return (
    <div className="policy-inspector">
      <h2>📋 Policy Inspector (loadPolicy demo)</h2>
      <p className="hint">
        Edit the JSON below and click Parse. Invalid resources, actions, or
        condition fields produce typed <code>PolicyError</code>s.
      </p>

      <textarea
        className="policy-textarea"
        value={raw}
        onChange={(e) => setRaw(e.target.value)}
        rows={12}
        spellCheck={false}
      />

      <div className="policy-actions">
        <button className="btn btn-primary" onClick={parse}>
          Parse & Validate
        </button>
        <button
          className="btn btn-ghost"
          onClick={() => {
            setRaw(
              JSON.stringify(
                [
                  { kind: "can", action: "frobnicate", resource: "Post" },
                  { kind: "can", action: "read", resource: "Widget" },
                  {
                    kind: "can",
                    action: "update",
                    resource: "Post",
                    condition: { sverestatus: true },
                  },
                ],
                null,
                2,
              ),
            );
            setResult(null);
          }}
        >
          Load Invalid Example
        </button>
        <button
          className="btn btn-ghost"
          onClick={() => {
            setRaw(JSON.stringify(SAMPLE_POLICY_JSON, null, 2));
            setResult(null);
          }}
        >
          Reset
        </button>
      </div>

      {result !== null && (
        <div className={`policy-result ${result.ok ? "result-ok" : "result-err"}`}>
          {result.ok ? (
            <>
              <p>
                ✅ <strong>Valid policy</strong> — {result.rules.length} rules
                loaded
              </p>
              <pre className="code-block">
                {JSON.stringify(result.rules, null, 2)}
              </pre>
            </>
          ) : (
            <>
              <p>
                ❌ <strong>Policy errors</strong> ({result.errors.length})
              </p>
              <ul className="error-list">
                {result.errors.map((err, i) => (
                  <li key={i}>
                    <PolicyErrorView error={err} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function PolicyErrorView({ error }: { error: PolicyError }): React.JSX.Element {
  // Exhaustive switch over the discriminated PolicyError union
  switch (error.kind) {
    case "UnknownResource":
      return (
        <span>
          <strong>UnknownResource</strong>: "{error.resource}" is not in the
          subjects map
        </span>
      );
    case "UnknownAction":
      return (
        <span>
          <strong>UnknownAction</strong>: "{error.action}" is not a valid
          action on "{error.resource}"
        </span>
      );
    case "BadCondition":
      return (
        <span>
          <strong>BadCondition</strong>: field "{error.field}" on "
          {error.resource}" is not a known shape field
        </span>
      );
    case "BadOperator":
      return (
        <span>
          <strong>BadOperator</strong>: "{error.operator}" is not a valid
          operator on field "{error.field}"
        </span>
      );
    default: {
      // Exhaustiveness — PolicyError must be `never` here
      const _: never = error;
      return <span>Unknown error</span>;
    }
  }
}
