import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Ocorreu uma falha inesperada na aplicação.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('ErrorBoundary capturou erro:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF7F2] text-[#2C1E16] flex items-center justify-center p-6">
          <div className="max-w-lg w-full border border-[#D8CEC0] bg-[#EFE9DE]/40 p-8 text-center">
            <p className="text-xs uppercase tracking-[0.2em] text-[#5A473C] mb-3">Òsétúrá</p>
            <h1 className="font-editorial text-3xl font-semibold mb-3">
              Algo interrompeu a navegação
            </h1>
            <p className="text-sm text-[#5A473C] mb-6 leading-relaxed">
              Não foi possível concluir a operação solicitada. Verifique sua conexão ou tente
              recarregar a página.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-3 bg-[#2C1E16] text-[#FAF7F2] text-sm font-medium hover:bg-[#A9553B] transition-colors cursor-pointer"
            >
              Recarregar loja
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
