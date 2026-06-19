import { Component, type ReactNode } from "react";
import type { PolicyError } from "../ability/types";

// ── Typed error boundary ──────────────────────────────────────────────────────
// React error boundaries must still be class components (no hook equivalent yet).
// This one catches AbilityError (thrown by misconfiguration) and PolicyError arrays.

export class AbilityError extends Error {
  readonly policyErrors: ReadonlyArray<PolicyError>;

  constructor(message: string, policyErrors: ReadonlyArray<PolicyError> = []) {
    super(message);
    this.name = "AbilityError";
    this.policyErrors = policyErrors;
  }
}

interface AbilityErrorBoundaryProps {
  children: ReactNode;
  fallback?: (error: AbilityError) => ReactNode;
}

interface AbilityErrorBoundaryState {
  error: AbilityError | null;
}

export class AbilityErrorBoundary extends Component<
  AbilityErrorBoundaryProps,
  AbilityErrorBoundaryState
> {
  override state: AbilityErrorBoundaryState = { error: null };

  static getDerivedStateFromError(
    error: unknown,
  ): AbilityErrorBoundaryState {
    if (error instanceof AbilityError) {
      return { error };
    }
    // Re-throw non-ability errors so they bubble normally
    throw error;
  }

  override componentDidCatch(error: Error): void {
    if (import.meta.env.DEV && error instanceof AbilityError) {
      console.group("[TypedAbility] AbilityError caught by boundary");
      console.error(error.message);
      if (error.policyErrors.length > 0) {
        console.table(error.policyErrors);
      }
      console.groupEnd();
    }
  }

  override render(): ReactNode {
    const { error } = this.state;
    if (error !== null) {
      if (this.props.fallback !== undefined) {
        return this.props.fallback(error);
      }
      return <DefaultErrorFallback error={error} />;
    }
    return this.props.children;
  }
}

function DefaultErrorFallback({ error }: { error: AbilityError }): React.JSX.Element {
  return (
    <div className="error-boundary">
      <h3>⚠️ Ability Configuration Error</h3>
      <p>{error.message}</p>
      {error.policyErrors.length > 0 && (
        <details>
          <summary>Policy Errors ({error.policyErrors.length})</summary>
          <ul>
            {error.policyErrors.map((e, i) => (
              <li key={i}>
                <strong>{e.kind}</strong>:{" "}
                {e.kind === "UnknownResource" && `unknown resource "${e.resource}"`}
                {e.kind === "UnknownAction" &&
                  `unknown action "${e.action}" on "${e.resource}"`}
                {e.kind === "BadCondition" &&
                  `bad condition field "${e.field}" on "${e.resource}"`}
                {e.kind === "BadOperator" &&
                  `bad operator "${e.operator}" on field "${e.field}"`}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
