import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
  pageName: string;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class PageErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error(`Erro ao carregar a página [${this.props.pageName}]:`, error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="bg-[var(--color-surface)] border border-red-500/30 rounded-3xl p-6 sm:p-8 text-center space-y-4 shadow-xl max-w-xl mx-auto my-6">
          <div className="w-14 h-14 rounded-2xl bg-red-500/10 text-red-400 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-red-400">
            Falha ao abrir a página ({this.props.pageName})
          </h2>
          <p className="text-xs text-[#8CA0BD]">
            Ocorreu um erro inesperado ao renderizar esta seção.
          </p>
          {this.state.error && (
            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-left text-xs font-mono text-red-300 overflow-x-auto max-h-32">
              {this.state.error.message || String(this.state.error)}
            </div>
          )}
          <div className="pt-2 flex justify-center gap-3">
            <button
              onClick={() => this.setState({ hasError: false, error: undefined })}
              className="py-2.5 px-6 rounded-xl bg-[var(--color-primary)] text-[var(--color-bg-app)] font-bold text-xs inline-flex items-center gap-2"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Tentar Novamente</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
