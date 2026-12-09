import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw, RotateCcw, ShieldAlert } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  errorKind: 'permission' | 'quota' | 'offline' | 'generic';
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
    errorKind: 'generic',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let message = error.message || 'An unexpected application error occurred.';
    let errorKind: ErrorBoundaryState['errorKind'] = 'generic';

    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string };
      if (parsed && typeof parsed.error === 'string') {
        message = parsed.error;
      }
    } catch {
      // Plain error message
    }

    const lower = message.toLowerCase();
    if (lower.includes('permission') || lower.includes('insufficient')) {
      errorKind = 'permission';
    } else if (lower.includes('quota') || lower.includes('resource-exhausted')) {
      errorKind = 'quota';
    } else if (lower.includes('offline') || lower.includes('network')) {
      errorKind = 'offline';
    }

    return {
      hasError: true,
      errorMessage: message,
      errorKind,
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Bandlinkz ErrorBoundary caught:', error, info);
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '', errorKind: 'generic' });
  };

  private handleReload = () => {
    window.location.reload();
  };

  public render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const title =
      this.state.errorKind === 'permission'
        ? 'Access Restricted'
        : this.state.errorKind === 'quota'
          ? 'Daily Database Limit Reached'
          : this.state.errorKind === 'offline'
            ? 'Connection Interrupted'
            : 'Something went wrong';

    const description =
      this.state.errorKind === 'permission'
        ? 'Your account does not have permission to perform that database operation. Sign in with an authorized Bandlinkz member account and try again.'
        : this.state.errorKind === 'quota'
          ? 'The project Firestore free-tier daily quota was reached. Quotas reset daily at midnight Pacific.'
          : this.state.errorKind === 'offline'
            ? 'Unable to reach Bandlinkz cloud services right now. Check your internet connection and retry.'
            : this.state.errorMessage;

    return (
      <div className="min-h-screen bg-bz-bg text-bz-text flex items-center justify-center p-6">
        <div className="max-w-md w-full p-7 bz-card bg-bz-surface border border-bz-border space-y-5 text-center shadow-2xl">
          <div className="w-12 h-12 bz-ctrl bg-bz-danger-bg border border-bz-danger-border text-bz-danger flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-extrabold text-bz-text">{title}</h1>
            <p className="text-sm text-bz-muted leading-relaxed">{description}</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
            <button
              type="button"
              onClick={this.handleReset}
              className="min-h-[44px] px-5 py-2.5 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Return to App</span>
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="min-h-[44px] px-4 py-2.5 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover border border-bz-border-strong text-bz-text font-medium text-sm inline-flex items-center justify-center gap-2 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reload Page</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
