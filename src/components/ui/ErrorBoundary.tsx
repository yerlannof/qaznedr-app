'use client';

import React, { Component, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import Link from 'next/link';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export default class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    // Log to error tracking service in production
    if (process.env.NODE_ENV === 'production') {
      // Send to error tracking service (e.g., Sentry)
      // logErrorToService(error, errorInfo);
    }
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="min-h-screen bg-brand-bg flex items-center justify-center px-4">
          <div className="max-w-md w-full bg-brand-surface rounded-lg shadow-lg p-6">
            <div className="flex flex-col items-center text-center">
              <div className="w-16 h-16 bg-brand-bad-tint rounded-full flex items-center justify-center mb-4">
                <AlertTriangle className="w-8 h-8 text-brand-bad" />
              </div>

              <h1 className="text-2xl font-bold text-brand-ink mb-2">
                Что-то пошло не так
              </h1>

              <p className="text-brand-muted mb-6">
                Произошла непредвиденная ошибка. Мы уже работаем над ее
                устранением.
              </p>

              {process.env.NODE_ENV === 'development' && this.state.error && (
                <details className="w-full mb-6 text-left">
                  <summary className="cursor-pointer text-sm text-brand-muted hover:text-brand-ink">
                    Подробности ошибки
                  </summary>
                  <pre className="mt-2 text-xs bg-brand-hair p-3 rounded overflow-auto">
                    {this.state.error.stack}
                  </pre>
                </details>
              )}

              <div className="flex gap-3 w-full">
                <button
                  onClick={this.handleReset}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-brand-pill text-brand-pill-ink rounded-lg hover:opacity-90 transition-colors"
                >
                  <RefreshCw className="w-4 h-4" />
                  Перезагрузить
                </button>

                <Link
                  href="/"
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-brand-hair text-brand-ink rounded-lg hover:bg-brand-hair transition-colors"
                >
                  <Home className="w-4 h-4" />
                  На главную
                </Link>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// Async Error Boundary for Suspense
export function AsyncErrorBoundary({ children }: { children: ReactNode }) {
  return (
    <ErrorBoundary
      fallback={
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <AlertTriangle className="w-12 h-12 text-brand-muted mx-auto mb-4" />
            <p className="text-brand-muted">Не удалось загрузить данные</p>
            <button
              onClick={() =>
                typeof window !== 'undefined' && window.location.reload()
              }
              className="mt-4 px-4 py-2 bg-brand-pill text-brand-pill-ink rounded-lg hover:opacity-90 transition-colors"
            >
              Попробовать снова
            </button>
          </div>
        </div>
      }
    >
      {children}
    </ErrorBoundary>
  );
}
