import React, { Component, ErrorInfo, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { registrarServiceWorker } from './lib/pwa';

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[var(--color-bg-app)] text-[#E6EDF7] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[var(--color-surface)] border border-red-500/30 rounded-3xl p-8 text-center space-y-4 shadow-2xl">
            <h1 className="text-xl font-bold text-red-400">Algo deu errado</h1>
            <p className="text-xs text-[#8CA0BD]">Ocorreu um erro inesperado na aplicação. Por favor, recarregue a página.</p>
            <button
              onClick={() => window.location.reload()}
              className="py-2.5 px-6 rounded-xl bg-[var(--color-primary)] text-[var(--color-bg-app)] font-bold text-xs"
            >
              Recarregar Página
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}


createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);

registrarServiceWorker();
