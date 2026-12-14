import { Routes, Route, Navigate } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { PortalShell } from "@/components/layout/PortalShell";
import { ProtectedRoute } from "@/routes/ProtectedRoute";
import { useAuth } from "@/contexts/AuthContext";

import Login from "@/pages/Login";
import Registrar from "@/pages/Registrar";
import PortalServidorApp from "@/pages/portal-servidor/PortalServidorApp";
import PortalChamados from "@/pages/portal/PortalChamados";
import PortalChamadoDetalhe from "@/pages/portal/PortalChamadoDetalhe";
import PortalAjuda from "@/pages/portal/PortalAjuda";
import PortalArtigo from "@/pages/portal/PortalArtigo";
import Dashboard from "@/pages/Dashboard";
import ItensLista from "@/pages/itens/ItensLista";
import ItemDetalhe from "@/pages/itens/ItemDetalhe";
import Movimentacoes from "@/pages/Movimentacoes";
import KanbanManutencao from "@/pages/manutencao/KanbanManutencao";
import DashboardChamados from "@/pages/manutencao/DashboardChamados";
import Chamados from "@/pages/manutencao/Chamados";
import OrdemServicoDetalhe from "@/pages/manutencao/OrdemServicoDetalhe";
import Alertas from "@/pages/Alertas";
import Termos from "@/pages/Termos";
import Conhecimento from "@/pages/conhecimento/Conhecimento";
import ConhecimentoDetalhe from "@/pages/conhecimento/ConhecimentoDetalhe";
import Relatorios from "@/pages/Relatorios";
import Categorias from "@/pages/cadastros/Categorias";
import Setores from "@/pages/cadastros/Setores";
import Unidades from "@/pages/cadastros/Unidades";
import Servidores from "@/pages/cadastros/Servidores";
import Fornecedores from "@/pages/cadastros/Fornecedores";
import Contratos from "@/pages/cadastros/Contratos";
import Reservas from "@/pages/Reservas";
import Usuarios from "@/pages/cadastros/Usuarios";
import ConfigChamadosPage from "@/pages/config/ConfigChamadosPage";
import Auditoria from "@/pages/Auditoria";
import SemPermissao from "@/pages/SemPermissao";
import NaoEncontrado from "@/pages/NaoEncontrado";

export default function App() {
  const { ehSolicitante } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/registrar" element={<Registrar />} />
      <Route path="/sem-permissao" element={<SemPermissao />} />

      {/* Portal do solicitante (servidor): mini-app isolado com auth própria. */}
      <Route path="/portal/*" element={<PortalServidorApp />} />


      {/* Rotas autenticadas. Solicitante (usuário final) usa o portal enxuto;
          a equipe de T.I. usa o painel completo. */}
      <Route element={<ProtectedRoute />}>
        {ehSolicitante ? (
          <Route element={<PortalShell />}>
            <Route path="/" element={<PortalChamados />} />
            <Route path="/chamado/:id" element={<PortalChamadoDetalhe />} />
            <Route path="/ajuda" element={<PortalAjuda />} />
            <Route path="/ajuda/:id" element={<PortalArtigo />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        ) : (
        <Route element={<AppShell />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/itens" element={<ItensLista key="consumo" tipo="consumo" />} />
          <Route path="/itens/:id" element={<ItemDetalhe />} />
          <Route path="/patrimonio" element={<ItensLista key="patrimonio" tipo="patrimonio" />} />
          <Route path="/patrimonio/:id" element={<ItemDetalhe />} />
          <Route path="/movimentacoes" element={<Movimentacoes />} />
          <Route path="/manutencao" element={<Chamados />} />
          <Route path="/manutencao/kanban" element={<KanbanManutencao />} />
          <Route path="/manutencao/dashboard" element={<DashboardChamados />} />
          <Route path="/manutencao/:id" element={<OrdemServicoDetalhe />} />
          <Route path="/reservas" element={<Reservas />} />
          <Route path="/alertas" element={<Alertas />} />
          <Route path="/termos" element={<Termos />} />
          <Route path="/conhecimento" element={<Conhecimento />} />
          <Route path="/conhecimento/:id" element={<ConhecimentoDetalhe />} />
          <Route path="/relatorios" element={<Relatorios />} />
          <Route path="/categorias" element={<Categorias />} />
          <Route path="/setores" element={<Setores />} />
          <Route path="/unidades" element={<Unidades />} />
          <Route path="/servidores" element={<Servidores />} />
          <Route path="/fornecedores" element={<Fornecedores />} />
          <Route path="/contratos" element={<Contratos />} />

          {/* Rotas privilegiadas: administrador ou operador com a permissão. */}
          <Route element={<ProtectedRoute permissao="usuarios.gerenciar" />}>
            <Route path="/usuarios" element={<Usuarios />} />
          </Route>
          <Route
            element={
              <ProtectedRoute
                permissoes={[
                  "config.gerenciar",
                  "chamados.categorias",
                  "chamados.respostas",
                ]}
              />
            }
          >
            <Route path="/config/chamados" element={<ConfigChamadosPage />} />
          </Route>
          <Route element={<ProtectedRoute permissao="auditoria.ver" />}>
            <Route path="/auditoria" element={<Auditoria />} />
          </Route>

          <Route path="*" element={<NaoEncontrado />} />
        </Route>
        )}
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
