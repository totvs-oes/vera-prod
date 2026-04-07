import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, KeyRound, Copy, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiUrl } from '@/lib/api';
import { toast } from 'sonner';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [newPassword, setNewPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch(apiUrl('/api/auth/forgot-password'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || 'Erro ao resetar senha');
        return;
      }

      if (data.newPassword) {
        setNewPassword(data.newPassword);
      } else {
        toast.info('Se o email estiver cadastrado, uma nova senha foi gerada.');
      }
    } catch {
      toast.error('Erro de conexão com o servidor');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (!newPassword) return;
    navigator.clipboard.writeText(newPassword);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen grid-bg flex items-center justify-center px-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary/10 border border-primary/30 mb-2">
            <Bot className="w-6 h-6 text-primary" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight glow-text">
            Resetar senha
          </h1>
          <p className="text-muted-foreground text-sm">
            Informe seu email para gerar uma nova senha temporária
          </p>
        </div>

        {!newPassword ? (
          <form onSubmit={handleSubmit} className="glass-card p-6 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="seu@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="bg-muted border-border"
              />
            </div>

            <Button type="submit" className="w-full gap-2" disabled={loading}>
              <KeyRound className="w-4 h-4" />
              {loading ? 'Gerando...' : 'Gerar nova senha'}
            </Button>
          </form>
        ) : (
          <div className="glass-card p-6 space-y-4">
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Sua nova senha temporária:</p>
              <div className="flex items-center gap-2">
                <code className="flex-1 bg-muted px-3 py-2 rounded text-sm font-mono text-foreground border border-border">
                  {newPassword}
                </code>
                <Button size="sm" variant="outline" onClick={handleCopy} className="shrink-0">
                  {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
                </Button>
              </div>
              <p className="text-xs text-yellow-400">
                Anote sua senha — ela não será exibida novamente.
              </p>
            </div>

            <Link to="/login">
              <Button className="w-full">Ir para o login</Button>
            </Link>
          </div>
        )}

        <p className="text-center text-sm text-muted-foreground">
          Lembrou a senha?{' '}
          <Link to="/login" className="text-primary hover:underline font-medium">
            Voltar ao login
          </Link>
        </p>
      </div>
    </div>
  );
};

export default ForgotPassword;
