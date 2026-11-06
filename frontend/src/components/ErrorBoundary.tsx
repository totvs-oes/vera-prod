import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { AlertTriangle, RotateCcw } from 'lucide-react';

// Captura erros de render da árvore filha e mostra um aviso em vez de desmontar tudo (tela preta).
// "Tentar de novo" reseta o estado e re-renderiza; "Recarregar" dá reload na página.
interface Props {
  children: ReactNode;
  /** Mensagem mostrada no aviso. */
  message?: string;
  /** Muda este valor (ex.: id do slide) para resetar o boundary automaticamente ao trocar de contexto. */
  resetKey?: unknown;
}
interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Loga para depuração (não quebra a UI).
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  componentDidUpdate(prev: Props) {
    // Troca de contexto (ex.: outro slide) limpa o erro para tentar renderizar de novo.
    if (this.state.hasError && prev.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, error: null });
    }
  }

  reset = () => this.setState({ hasError: false, error: null });

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="flex-1 min-h-0 flex items-center justify-center p-6">
        <div className="max-w-md text-center space-y-3">
          <AlertTriangle className="w-8 h-8 mx-auto text-destructive" />
          <p className="text-sm font-medium">{this.props.message ?? 'Algo quebrou ao renderizar.'}</p>
          {this.state.error?.message && (
            <p className="text-[11px] text-muted-foreground break-words">{this.state.error.message}</p>
          )}
          <div className="flex items-center justify-center gap-2 pt-1">
            <Button size="sm" variant="outline" className="gap-1.5" onClick={this.reset}>
              <RotateCcw className="w-3.5 h-3.5" /> Tentar de novo
            </Button>
            <Button size="sm" variant="ghost" onClick={() => window.location.reload()}>Recarregar</Button>
          </div>
        </div>
      </div>
    );
  }
}
