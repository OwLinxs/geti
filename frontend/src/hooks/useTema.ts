import * as React from "react";

export type Tema = "claro" | "escuro";

const CHAVE = "sige-ti-tema";

function temaInicial(): Tema {
  if (typeof document !== "undefined" &&
      document.documentElement.classList.contains("dark")) {
    return "escuro";
  }
  try {
    const salvo = localStorage.getItem(CHAVE);
    if (salvo === "claro" || salvo === "escuro") return salvo;
  } catch {
    /* ignore */
  }
  if (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  ) {
    return "escuro";
  }
  return "claro";
}

// Gerencia o tema claro/escuro: aplica a classe `.dark` no <html> e persiste a
// escolha. A classe inicial já é definida por um script em index.html (anti-flash).
export function useTema() {
  const [tema, setTema] = React.useState<Tema>(temaInicial);

  React.useEffect(() => {
    const raiz = document.documentElement;
    raiz.classList.toggle("dark", tema === "escuro");
    try {
      localStorage.setItem(CHAVE, tema);
    } catch {
      /* ignore */
    }
  }, [tema]);

  const alternar = React.useCallback(
    () => setTema((t) => (t === "escuro" ? "claro" : "escuro")),
    []
  );

  return { tema, setTema, alternar };
}
