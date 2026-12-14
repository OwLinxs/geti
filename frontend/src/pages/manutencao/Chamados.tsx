import * as React from "react";
import { Plus, List, LayoutGrid, BarChart3 } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { OrdemServicoForm } from "./OrdemServicoForm";
import Manutencao from "./Manutencao";
import KanbanManutencao from "./KanbanManutencao";
import DashboardChamados from "./DashboardChamados";
import { itensApi, usuariosApi } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { useReferencias } from "@/hooks/useReferencias";
import { cn } from "@/lib/utils";
import type { Item, Usuario } from "@/types";

type Aba = "quadro" | "lista" | "painel";

const ABAS: { valor: Aba; rotulo: string; Icone: typeof List }[] = [
  { valor: "quadro", rotulo: "Quadro", Icone: LayoutGrid },
  { valor: "lista", rotulo: "Lista", Icone: List },
  { valor: "painel", rotulo: "Painel", Icone: BarChart3 },
];

// Tela única de chamados da equipe: alterna entre Quadro (kanban), Lista e
// Painel (dashboard) por abas internas, com "Abrir chamado" sempre visível.
export default function Chamados() {
  const { ehAdministrador, usuario } = useAuth();
  const { setores, servidores, unidades } = useReferencias();

  const [aba, setAba] = React.useState<Aba>("quadro");
  const [formAberto, setFormAberto] = React.useState(false);
  // Bump para forçar a aba ativa a recarregar após abrir um chamado.
  const [recarregar, setRecarregar] = React.useState(0);

  const [itens, setItens] = React.useState<Item[]>([]);
  const [tecnicos, setTecnicos] = React.useState<Usuario[]>([]);

  React.useEffect(() => {
    itensApi
      .listar({ tamanho: 500, baixado: false })
      .then((r) => setItens(r.dados))
      .catch(() => setItens([]));
    if (ehAdministrador) {
      usuariosApi
        .listar()
        .then((us) => setTecnicos(us.filter((u) => u.ativo)))
        .catch(() => setTecnicos([]));
    }
  }, [ehAdministrador]);

  return (
    <div>
      <PageHeader
        titulo="Chamados"
        descricao="Atendimentos de T.I.: quadro, lista e painel em um só lugar."
        acao={
          <Button onClick={() => setFormAberto(true)}>
            <Plus className="h-4 w-4" /> Abrir chamado
          </Button>
        }
      />

      {/* Abas internas. */}
      <div className="mb-4 inline-flex rounded-md border border-border bg-muted/40 p-1">
        {ABAS.map(({ valor, rotulo, Icone }) => (
          <button
            key={valor}
            type="button"
            onClick={() => setAba(valor)}
            className={cn(
              "flex items-center gap-1.5 rounded px-3 py-1.5 text-sm font-medium transition-colors",
              aba === valor
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Icone className="h-4 w-4" />
            {rotulo}
          </button>
        ))}
      </div>

      {aba === "quadro" && (
        <KanbanManutencao embutido recarregarKey={recarregar} />
      )}
      {aba === "lista" && (
        <Manutencao embutido recarregarKey={recarregar} />
      )}
      {aba === "painel" && (
        <DashboardChamados embutido recarregarKey={recarregar} />
      )}

      <OrdemServicoForm
        aberto={formAberto}
        ordem={null}
        itens={itens}
        setores={setores}
        servidores={servidores}
        unidades={unidades}
        tecnicos={tecnicos}
        usuarioAtual={usuario}
        onFechar={() => setFormAberto(false)}
        onSalvo={() => {
          setFormAberto(false);
          setRecarregar((n) => n + 1);
        }}
      />
    </div>
  );
}
