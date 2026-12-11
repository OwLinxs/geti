import * as React from "react";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ComboboxOption {
  value: string;
  label: string;
  busca?: string; // texto extra considerado no filtro (ex.: matrícula)
}

interface ComboboxProps {
  options: ComboboxOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  buscarPlaceholder?: string;
  vazio?: string;
  id?: string;
  className?: string;
}

// Combobox: Select com campo de busca. Sem dependência nova — painel absoluto
// + fechar ao clicar fora. Funciona dentro de Dialog (posição relativa).
export function Combobox({
  options,
  value,
  onChange,
  placeholder = "Selecione…",
  buscarPlaceholder = "Buscar…",
  vazio = "Nenhum resultado.",
  id,
  className,
}: ComboboxProps) {
  const [aberto, setAberto] = React.useState(false);
  const [busca, setBusca] = React.useState("");
  const raizRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const selecionado = options.find((o) => o.value === value);

  const filtradas = React.useMemo(() => {
    const q = busca.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) =>
      `${o.label} ${o.busca ?? ""}`.toLowerCase().includes(q)
    );
  }, [options, busca]);

  // Fecha ao clicar fora.
  React.useEffect(() => {
    if (!aberto) return;
    function aoClicar(e: MouseEvent) {
      if (raizRef.current && !raizRef.current.contains(e.target as Node)) {
        setAberto(false);
      }
    }
    document.addEventListener("mousedown", aoClicar);
    return () => document.removeEventListener("mousedown", aoClicar);
  }, [aberto]);

  // Ao abrir, limpa e foca a busca.
  React.useEffect(() => {
    if (!aberto) return;
    setBusca("");
    const t = setTimeout(() => inputRef.current?.focus(), 0);
    return () => clearTimeout(t);
  }, [aberto]);

  return (
    <div ref={raizRef} className={cn("relative", className)}>
      <button
        type="button"
        id={id}
        onClick={() => setAberto((v) => !v)}
        className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
      >
        <span
          className={cn(
            "line-clamp-1 text-left",
            !selecionado && "text-muted-foreground"
          )}
        >
          {selecionado ? selecionado.label : placeholder}
        </span>
        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
      </button>

      {aberto && (
        <div className="absolute z-50 mt-1 w-full overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-md">
          <div className="flex items-center border-b px-3">
            <Search className="h-4 w-4 shrink-0 opacity-50" />
            <input
              ref={inputRef}
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder={buscarPlaceholder}
              className="h-9 w-full bg-transparent px-2 text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
          <div className="max-h-56 overflow-y-auto p-1">
            {filtradas.length === 0 ? (
              <p className="px-2 py-3 text-center text-sm text-muted-foreground">
                {vazio}
              </p>
            ) : (
              filtradas.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => {
                    onChange(o.value);
                    setAberto(false);
                  }}
                  className={cn(
                    "flex w-full items-center rounded-sm px-2 py-1.5 text-left text-sm outline-none hover:bg-accent hover:text-accent-foreground",
                    o.value === value && "bg-accent/50"
                  )}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4 shrink-0",
                      o.value === value ? "opacity-100" : "opacity-0"
                    )}
                  />
                  <span className="line-clamp-1">{o.label}</span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
