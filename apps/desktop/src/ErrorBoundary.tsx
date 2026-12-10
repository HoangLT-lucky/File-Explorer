import { Component, type ErrorInfo, type ReactNode } from 'react';
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(_error: Error, _info: ErrorInfo) {
    /* Do not log potentially private component data. */
  }
  render() {
    return this.state.failed ? (
      <main role="alert">
        <h1>The interface could not load.</h1>
        <p>This panel could not render.</p>
        <button onClick={() => this.setState({ failed: false })}>Try again</button>
      </main>
    ) : (
      this.props.children
    );
  }
}
