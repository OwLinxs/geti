import * as React from "react";
import { useNavigate } from "react-router-dom";
import { LifeBuoy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/FormField";
import { Spinner } from "@/components/ui/spinner";
import { usePortalAuth } from "@/contexts/PortalAuthContext";
import { camposInvalidos, mensagemErro } from "@/services/api/client";

export default function PortalServidorPrimeiroAcesso() {
  const { primeiroAcesso } = usePortalAuth();
  const navigate = useNavigate();

  const [matricula, setMatricula] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [senha, setSenha] = React.useState("");
  const [senha2, setSenha2] = React.useState("");
  const [erro, setErro] = React.useState<string | null>(null);
  const [enviando, setEnviando] = React.useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    if (!matricula.trim() || !email.trim() || !senha) {
      setErro("Preencha matrícula, e-mail e senha.");
      return;
    }
    if (senha.length < 8) {
      setErro("A senha deve ter ao menos 8 caracteres.");
      return;
    }
    if (senha !== senha2) {
      setErro("As senhas não conferem.");
      return;
    }
    setEnviando(true);
    try {
      await primeiroAcesso(matricula.trim(), email.trim(), senha);
      navigate("/portal", { replace: true });
    } catch (err) {
      const campos = camposInvalidos(err);
      setErro(
        campos
          ? Object.values(campos).join(" ")
          : mensagemErro(err, "Não foi possível liberar o acesso.")
      );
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
              Primeiro acesso
            </h1>
            <p className="text-sm text-muted-foreground">
              Defina sua senha para acessar o portal.
            </p>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-card p-6 shadow-sm">
          <p className="mb-5 text-sm text-muted-foreground">
            Informe a matrícula e o e-mail cadastrados pelo setor de T.I. e
            escolha uma senha.
          </p>

          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            <FormField label="Matrícula" htmlFor="matricula" obrigatorio>
              <Input
                id="matricula"
                value={matricula}
                onChange={(e) => setMatricula(e.target.value)}
                disabled={enviando}
              />
            </FormField>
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
                autoComplete="new-password"
                placeholder="mínimo 8 caracteres"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                disabled={enviando}
              />
            </FormField>
            <FormField label="Confirmar senha" htmlFor="senha2" obrigatorio>
              <Input
                id="senha2"
                type="password"
                autoComplete="new-password"
                value={senha2}
                onChange={(e) => setSenha2(e.target.value)}
                disabled={enviando}
              />
            </FormField>

            {erro && (
              <div className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                {erro}
              </div>
            )}

            <Button type="submit" className="w-full" disabled={enviando}>
              {enviando ? <Spinner className="h-4 w-4" /> : "Definir senha e entrar"}
            </Button>
          </form>

          <p className="mt-4 text-center text-sm text-muted-foreground">
            Já tem senha?{" "}
            <button
              type="button"
              className="font-medium text-primary hover:underline"
              onClick={() => navigate("/portal/login")}
            >
              Entrar
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
