import * as React from "react";
import { Bell, BellOff, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  ativarPush,
  desativarPush,
  estadoPush,
  pushSuportado,
  type EstadoPush,
} from "@/lib/push";

// Evento beforeinstallprompt (não tipado no lib padrão do TS).
interface PromptInstalacao extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

// Botão de notificações push + atalho para instalar o app (PWA). Pensado para
// a equipe de T.I. acompanhar novos chamados no celular.
export function NotificacoesPush() {
  const { toast } = useToast();
  const [estado, setEstado] = React.useState<EstadoPush>("inativo");
  const [ocupado, setOcupado] = React.useState(false);
  const [instalar, setInstalar] = React.useState<PromptInstalacao | null>(null);

  React.useEffect(() => {
    if (pushSuportado()) estadoPush().then(setEstado);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstalar(e as PromptInstalacao);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    const onInstalado = () => setInstalar(null);
    window.addEventListener("appinstalled", onInstalado);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalado);
    };
  }, []);

  async function alternar() {
    setOcupado(true);
    try {
      if (estado === "ativo") {
        await desativarPush();
        toast({ titulo: "Notificações desativadas.", variant: "success" });
      } else {
        await ativarPush();
        toast({
          titulo: "Notificações ativadas!",
          descricao: "Você será avisado de novos chamados.",
          variant: "success",
        });
      }
      setEstado(await estadoPush());
    } catch (err) {
      toast({
        titulo: "Não foi possível alterar as notificações",
        descricao: err instanceof Error ? err.message : String(err),
        variant: "destructive",
      });
    } finally {
      setOcupado(false);
    }
  }

  async function instalarApp() {
    if (!instalar) return;
    await instalar.prompt();
    await instalar.userChoice.catch(() => undefined);
    setInstalar(null);
  }

  return (
    <div className="flex items-center gap-1">
      {instalar && (
        <Button
          variant="outline"
          size="sm"
          onClick={instalarApp}
          title="Instalar o app no dispositivo"
        >
          <Download className="h-4 w-4" />
          <span className="hidden sm:inline">Instalar app</span>
        </Button>
      )}
      {pushSuportado() && estado !== "negado" && (
        <Button
          variant="ghost"
          size="icon"
          onClick={alternar}
          disabled={ocupado}
          aria-label={
            estado === "ativo"
              ? "Desativar notificações"
              : "Ativar notificações"
          }
          title={
            estado === "ativo"
              ? "Notificações ativas (clique para desativar)"
              : "Ativar notificações de chamados"
          }
        >
          {estado === "ativo" ? (
            <Bell className="h-5 w-5 text-primary" />
          ) : (
            <BellOff className="h-5 w-5 text-muted-foreground" />
          )}
        </Button>
      )}
    </div>
  );
}
