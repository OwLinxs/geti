import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FormField } from "@/components/FormField";
import type { CampoCategoriaChamado } from "@/types";

interface Props {
  campos: CampoCategoriaChamado[];
  valores: Record<number, string>;
  onChange: (campoId: number, valor: string) => void;
  // Erros vindos do backend, chaveados por "campo_<id>".
  erros?: Record<string, string>;
}

// Renderiza os campos customizados de uma categoria no formulário de abertura.
// O valor é sempre texto (booleano = "true"/"false"), coerente com o backend.
export function CamposChamadoDinamicos({
  campos,
  valores,
  onChange,
  erros = {},
}: Props) {
  if (campos.length === 0) return null;
  return (
    <div className="space-y-3">
      {campos.map((c) => {
        const id = `campo-${c.id}`;
        const valor = valores[c.id] ?? "";
        const erro = erros[`campo_${c.id}`];
        return (
          <FormField
            key={c.id}
            label={c.nome}
            htmlFor={id}
            obrigatorio={c.obrigatorio}
            erro={erro}
          >
            {c.tipo === "lista" ? (
              <Select value={valor} onValueChange={(v) => onChange(c.id, v)}>
                <SelectTrigger id={id}>
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {(c.opcoes ?? "")
                    .split("\n")
                    .map((o) => o.trim())
                    .filter(Boolean)
                    .map((o) => (
                      <SelectItem key={o} value={o}>
                        {o}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            ) : c.tipo === "booleano" ? (
              <div className="flex items-center gap-2">
                <Switch
                  id={id}
                  checked={valor === "true"}
                  onCheckedChange={(v) => onChange(c.id, v ? "true" : "false")}
                />
                <span className="text-sm text-muted-foreground">
                  {valor === "true" ? "Sim" : "Não"}
                </span>
              </div>
            ) : (
              <Input
                id={id}
                type={
                  c.tipo === "numero"
                    ? "number"
                    : c.tipo === "data"
                      ? "date"
                      : "text"
                }
                value={valor}
                onChange={(e) => onChange(c.id, e.target.value)}
              />
            )}
          </FormField>
        );
      })}
    </div>
  );
}

// AtributosChamado mostra, em leitura, os campos customizados preenchidos na
// abertura (usado nos detalhes do chamado, equipe e portal).
export function AtributosChamado({
  atributos,
}: {
  atributos?: import("@/types").OrdemServicoAtributo[] | null;
}) {
  const lista = (atributos ?? []).filter((a) => a.valor?.trim());
  if (lista.length === 0) return null;
  return (
    <dl className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2">
      {lista.map((a) => {
        const booleano = a.campo?.tipo === "booleano";
        const valor = booleano
          ? a.valor === "true"
            ? "Sim"
            : "Não"
          : a.valor;
        return (
          <div key={a.id}>
            <dt className="text-xs text-muted-foreground">
              {a.campo?.nome ?? "Campo"}
            </dt>
            <dd className="text-sm font-medium text-foreground">{valor}</dd>
          </div>
        );
      })}
    </dl>
  );
}

// Monta o payload de atributos (apenas os preenchidos) a partir do estado.
export function montarAtributos(
  valores: Record<number, string>
): { campo_id: number; valor: string }[] {
  return Object.entries(valores)
    .filter(([, v]) => v != null && String(v).trim() !== "")
    .map(([k, v]) => ({ campo_id: Number(k), valor: String(v) }));
}
