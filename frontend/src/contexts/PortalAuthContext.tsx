import * as React from "react";
import type { Servidor } from "@/types";
import { portalAuthApi } from "@/services/api/portalServidor";
import {
  clearPortalToken,
  getPortalToken,
  setPortalOnUnauthorized,
  setPortalToken,
} from "@/services/api/portalClient";

interface PortalAuthContextValue {
  servidor: Servidor | null;
  carregando: boolean;
  autenticado: boolean;
  entrar: (email: string, senha: string) => Promise<void>;
  primeiroAcesso: (
    matricula: string,
    email: string,
    senha: string
  ) => Promise<void>;
  sair: () => void;
}

const PortalAuthContext = React.createContext<PortalAuthContextValue | null>(
  null
);

export function usePortalAuth() {
  const ctx = React.useContext(PortalAuthContext);
  if (!ctx)
    throw new Error("usePortalAuth deve ser usado dentro de PortalAuthProvider");
  return ctx;
}

export function PortalAuthProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [servidor, setServidor] = React.useState<Servidor | null>(null);
  const [carregando, setCarregando] = React.useState(true);

  React.useEffect(() => {
    setPortalOnUnauthorized(() => setServidor(null));
  }, []);

  // Restaura a sessão a partir do token do portal.
  React.useEffect(() => {
    const token = getPortalToken();
    if (!token) {
      setCarregando(false);
      return;
    }
    portalAuthApi
      .eu()
      .then((s) => setServidor(s))
      .catch(() => clearPortalToken())
      .finally(() => setCarregando(false));
  }, []);

  const entrar = React.useCallback(async (email: string, senha: string) => {
    const res = await portalAuthApi.login(email, senha);
    setPortalToken(res.token);
    setServidor(res.servidor);
  }, []);

  const primeiroAcesso = React.useCallback(
    async (matricula: string, email: string, senha: string) => {
      const res = await portalAuthApi.primeiroAcesso(matricula, email, senha);
      setPortalToken(res.token);
      setServidor(res.servidor);
    },
    []
  );

  const sair = React.useCallback(() => {
    clearPortalToken();
    setServidor(null);
  }, []);

  const value: PortalAuthContextValue = {
    servidor,
    carregando,
    autenticado: !!servidor,
    entrar,
    primeiroAcesso,
    sair,
  };

  return (
    <PortalAuthContext.Provider value={value}>
      {children}
    </PortalAuthContext.Provider>
  );
}
