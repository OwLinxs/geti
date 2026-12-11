import { Navigate, Route, Routes } from "react-router-dom";
import { PortalAuthProvider, usePortalAuth } from "@/contexts/PortalAuthContext";
import { PortalServidorShell } from "@/components/layout/PortalServidorShell";
import { CarregandoTela } from "@/components/ui/spinner";
import PortalServidorLogin from "./PortalServidorLogin";
import PortalServidorPrimeiroAcesso from "./PortalServidorPrimeiroAcesso";
import PortalServidorChamados from "./PortalServidorChamados";
import PortalServidorChamadoDetalhe from "./PortalServidorChamadoDetalhe";

// Gate de autenticação do portal. Sem sessão → login do portal.
function PortalProtegido() {
  const { autenticado, carregando } = usePortalAuth();
  if (carregando) return <CarregandoTela texto="Verificando sessão..." />;
  if (!autenticado) return <Navigate to="/portal/login" replace />;
  // O shell renderiza o <Outlet/> das rotas filhas internamente.
  return <PortalServidorShell />;
}

// Mini-app isolado do portal do solicitante (servidor), com auth própria.
export default function PortalServidorApp() {
  return (
    <PortalAuthProvider>
      <Routes>
        <Route path="login" element={<PortalServidorLogin />} />
        <Route path="primeiro-acesso" element={<PortalServidorPrimeiroAcesso />} />
        <Route element={<PortalProtegido />}>
          <Route index element={<PortalServidorChamados />} />
          <Route path="chamado/:id" element={<PortalServidorChamadoDetalhe />} />
        </Route>
        <Route path="*" element={<Navigate to="/portal" replace />} />
      </Routes>
    </PortalAuthProvider>
  );
}
