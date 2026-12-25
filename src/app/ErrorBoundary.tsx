import { Component, type ReactNode } from "react";

interface Props {
  readonly children: ReactNode;
}

interface State {
  readonly message: string | null;
}

/**
 * Shows an error message in place of a blank page, for example when the
 * browser cannot start WebGL or when a scene throws an error.
 */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { message: null };

  static getDerivedStateFromError(error: unknown): State {
    return { message: error instanceof Error ? error.message : String(error) };
  }

  override render(): ReactNode {
    if (this.state.message === null) {
      return this.props.children;
    }
    return (
      <main className="page">
        <h1>Something went wrong</h1>
        <p className="message" role="alert">
          {this.state.message}
        </p>
        <a href="./">All scenes</a>
      </main>
    );
  }
}
