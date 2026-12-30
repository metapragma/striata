import { Component, type ReactNode } from "react";

interface Props {
  /** What shows in place of the part that has an error. It gets the message of the error. */
  readonly fallback: (message: string) => ReactNode;
  /** The same message, for a part of the page that is not in this place. */
  readonly onError?: (message: string) => void;
  readonly children: ReactNode;
}

interface State {
  readonly message: string | null;
}

/**
 * Shows other words in place of a part of the page that throws an error. The rest of
 * the page stays. A new address of the page is a new start.
 */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { message: null };

  static getDerivedStateFromError(error: unknown): State {
    return { message: error instanceof Error ? error.message : String(error) };
  }

  override componentDidCatch(): void {
    this.props.onError?.(this.state.message ?? "");
  }

  override componentDidMount(): void {
    window.addEventListener("hashchange", this.startAgain);
  }

  override componentWillUnmount(): void {
    window.removeEventListener("hashchange", this.startAgain);
  }

  private readonly startAgain = (): void => {
    this.setState({ message: null });
  };

  override render(): ReactNode {
    const { message } = this.state;
    return message === null ? this.props.children : this.props.fallback(message);
  }
}
