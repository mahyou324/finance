'use client';

import { Component } from 'react';
import type { ReactNode } from 'react';
import { logger } from '@/lib/logger';
import { Button } from '@/components/ui/button';
import { handleError } from '@/lib/error-handler';
import { AlertTriangle, RefreshCw, Copy, ChevronDown, ChevronUp } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
  context?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  showDetails: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null, showDetails: false };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    logger.error(`[ErrorBoundary${this.props.context ? `:${this.props.context}` : ''}] ${error.message}`, {
      stack: error.stack,
      componentStack: errorInfo.componentStack,
    });
    handleError(error, { context: this.props.context ?? 'ErrorBoundary', silent: true });
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, showDetails: false });
  };

  handleCopyError = () => {
    const { error } = this.state;
    if (!error) return;
    const text = `Error: ${error.message}\nStack: ${error.stack}`;
    navigator.clipboard.writeText(text).catch(() => {});
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;

      const { error, showDetails } = this.state;

      return (
        <div className="min-h-[50vh] flex items-center justify-center p-8">
          <div className="text-center space-y-5 max-w-lg">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-destructive/10">
              <AlertTriangle className="w-8 h-8 text-destructive" />
            </div>
            <div>
              <h2 className="text-xl font-semibold">Une erreur inattendue s&apos;est produite</h2>
              <p className="text-muted-foreground mt-1 text-sm">
                {this.props.context
                  ? `Une erreur est survenue dans le module "${this.props.context}".`
                  : 'Une erreur inattendue est survenue. Veuillez réessayer.'}
              </p>
            </div>

            {error && (
              <div className="text-left">
                <button
                  onClick={() => this.setState(s => ({ showDetails: !s.showDetails }))}
                  className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors mx-auto"
                >
                  {showDetails ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                  Détails de l&apos;erreur
                </button>
                {showDetails && (
                  <div className="mt-2 p-3 rounded-lg bg-muted/50 border text-xs font-mono text-muted-foreground overflow-auto max-h-32 relative">
                    <button
                      onClick={this.handleCopyError}
                      className="absolute top-1 right-1 p-1 rounded hover:bg-muted transition-colors"
                      title="Copier"
                    >
                      <Copy className="h-3 w-3" />
                    </button>
                    {error.message}
                    <br />
                    {error.stack?.split('\n').slice(1, 4).join('\n')}
                  </div>
                )}
              </div>
            )}

            <Button onClick={this.handleReset}>
              <RefreshCw className="mr-2 h-4 w-4" />
              Réessayer
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
