import React from "react";
import { RotateCcw, TriangleAlert } from "lucide-react";
import { recordError } from "../utils/errorLog";

interface ErrorBoundaryProps {
  children: React.ReactNode;
  /** Changing this value resets the boundary (e.g. on page navigation). */
  resetKey?: string;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Keeps one crashing page from blanking the whole app. The sidebar and
 * navigation stay alive, and the user can retry or reload.
 */
export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("GameVault page error:", error, info.componentStack);
    // Also keep it in the on-device error log (Data & Settings).
    recordError("react", error);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  private handleRetry = () => {
    this.setState({ error: null });
  };

  render() {
    if (!this.state.error) {
      return this.props.children;
    }
    return (
      <section className="error-boundary" role="alert">
        <TriangleAlert className="error-boundary-icon" aria-hidden="true" />
        <h2 className="error-boundary-title">This page hit a snag</h2>
        <p className="error-boundary-text">
          Something went wrong while showing this page. Your collection and
          journal are safe in this browser. Try again, or reload the app.
        </p>
        <div className="error-boundary-actions">
          <button type="button" className="primary-button" onClick={this.handleRetry}>
            <RotateCcw aria-hidden="true" /> Try again
          </button>
          <button
            type="button"
            className="outline-button"
            onClick={() => window.location.reload()}
          >
            Reload app
          </button>
        </div>
      </section>
    );
  }
}
