import * as React from "react";
import { useNavigate } from "react-router-dom";
import { LifeBuoy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/FormField";
import { Spinner } from "@/components/ui/spinner";
import { usePortalAuth } from "@/contexts/PortalAuthContext";
import { mensagemErro } from "@/services/api/client";

export default function PortalServidorLogin() {
  const { entrar, autenticado } = usePortalAuth();
  const navigate = useNavigate();

  const [email, setEmail] = React.useState("");
  const [senha, setSenha] = React.useState("");
  const [erro, setErro] = React.useState<string | null>(null);
  const [enviando, setEnviando] = React.useState(false);

  React.useEffect(() => {
    if (autenticado) navigate("/portal", { replace: true });
  }, [autenticado, navigate]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    if (!email.trim() || !senha) {
      setErro("Informe e-mail e senha.");
      return;
    }
    setEnviando(true);
    try {
      await entrar(email.trim(), senha);
      navigate("/portal", { replace: true });
    } catch (err) {
      setErro(mensagemErro(err, "E-mail ou senha inválidos."));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-secondary to-background p-4">
      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <LifeBuoy className="h-7 w-7" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Portal do solicitante
            </h1>
            <p className="text-sm text-muted-foreground">
              Abra e acompanhe seus chamados de T.I.
            </p>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-card p-6 shadow-sm">
          <h2 className="mb-1 text-lg font-semibold text-foreground">Entrar</h2>
          <p className="mb-5 text-sm text-muted-foreground">
            Use o e-mail cadastrado pelo setor de T.I.
          </p>

          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            <FormField label="E-mail" htmlFor="email" obrigatorio>
              <Input
                id="email"
                type="email"
                autoComplete="username"
                placeholder="seu.email@prefeitura.gov.br"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={enviando}
              />
            </FormField>

            <FormField label="Senha" htmlFor="senha" obrigatorio>
              <Input
                id="senha"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                disabled={enviando}
              />
            </FormField>

            {erro && (
              <div className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                {erro}
              </div>
            )}

            <Button type="submit" className="w-full" disabled={enviando}>
              {enviando ? <Spinner className="h-4 w-4" /> : "Entrar"}
            </Button>
          </form>

          <p className="mt-4 text-center text-sm text-muted-foreground">
            Primeiro acesso?{" "}
            <button
              type="button"
              className="font-medium text-primary hover:underline"
              onClick={() => navigate("/portal/primeiro-acesso")}
            >
              Definir minha senha
            </button>
          </p>
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          Acesso liberado pelo setor de T.I. Os dados são protegidos conforme a
          LGPD.
        </p>
      </div>
    </div>
  );
}
