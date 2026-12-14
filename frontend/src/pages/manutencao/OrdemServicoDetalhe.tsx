import * as React from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Pencil,
  Printer,
  Plus,
  Trash2,
  ChevronDown,
  ChevronRight,
  Layers,
  MessageCircle,
} from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormField } from "@/components/FormField";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ConversaChamado } from "@/components/ConversaChamado";
import { CarregandoTela, Spinner } from "@/components/ui/spinner";
import { OrdemServicoForm } from "./OrdemServicoForm";
import { DesdobrarOSDialog } from "@/components/DesdobrarOSDialog";
import {
  categoriasChamadoApi,
  itensApi,
  ordensServicoApi,
  usuariosApi,
} from "@/services/api";
import { mensagemErro, camposInvalidos } from "@/services/api/client";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/contexts/AuthContext";
import { useReferencias } from "@/hooks/useReferencias";
import { baixarBlob, formatarData, formatarDataHora } from "@/lib/format";
import { estadoSLA } from "@/lib/sla";
import { WHATSAPP_ATIVO } from "@/lib/flags";
import { AtributosChamado } from "@/components/CamposChamadoDinamicos";
import {
  PRIORIDADES_OS,
  STATUS_OS,
} from "@/lib/rotulos";
import type {
  CategoriaChamado,
  EventoChamado,
  Item,
  OrdemServico,
  OrdemServicoPayload,
  Usuario,
} from "@/types";

// Monta o payload completo a partir da OS atual, para edições pontuais (PUT
// exige o objeto inteiro; sobrescrevemos só o campo editado inline).
function payloadDaOS(os: OrdemServico): OrdemServicoPayload {
  return {
    item_id: os.item_id ?? 0,
    equipamento_descricao: os.equipamento_descricao ?? "",
    equipamento_identificacao: os.equipamento_identificacao ?? "",
    setor_id: os.setor_id ?? null,
    categoria_chamado_id: os.categoria_chamado_id ?? null,
    solicitante_id: os.solicitante_id ?? null,
    defeito_relatado: os.defeito_relatado,
    diagnostico: os.diagnostico ?? "",
    solucao_aplicada: os.solucao_aplicada ?? "",
    prioridade: os.prioridade,
    tecnico_id: os.tecnico_id ?? null,
  };
}

// Passo em edição no cliente (id opcional: novos passos ainda não persistidos).
interface PassoEdit {
  descricao: string;
  concluido: boolean;
  observacao: string;
}

export default function OrdemServicoDetalhe() {
  const { id } = useParams<{ id: string }>();
  const osId = Number(id);
  const navigate = useNavigate();
  const { toast } = useToast();
  const { ehAdministrador, usuario, pode } = useAuth();
  const { setores, servidores, unidades } = useReferencias();

  const [os, setOs] = React.useState<OrdemServico | null>(null);
  const [carregando, setCarregando] = React.useState(true);
  const [passos, setPassos] = React.useState<PassoEdit[]>([]);
  const [salvandoPassos, setSalvandoPassos] = React.useState(false);
  const [mudandoStatus, setMudandoStatus] = React.useState(false);
  const [atribuindo, setAtribuindo] = React.useState(false);
  const [checklistAberto, setChecklistAberto] = React.useState(false);
  const [catsChamado, setCatsChamado] = React.useState<CategoriaChamado[]>([]);
  const [classificando, setClassificando] = React.useState(false);

  React.useEffect(() => {
    categoriasChamadoApi
      .listar(true)
      .then(setCatsChamado)
      .catch(() => setCatsChamado([]));
  }, []);

  // Define departamento/categoria do chamado (dropdowns inline). Sentinela "0"
  // = sem valor.
  async function classificar(
    campo: "setor" | "categoria" | "prioridade",
    valor: string
  ) {
    if (!os) return;
    setClassificando(true);
    try {
      const num = valor === "0" ? null : Number(valor);
      const dados =
        campo === "setor"
          ? { setor_id: num }
          : campo === "categoria"
            ? { categoria_chamado_id: num }
            : { prioridade: valor };
      const atualizada = await ordensServicoApi.classificar(os.id, dados);
      setOs(atualizada);
    } catch (err) {
      toast({
        titulo: "Não foi possível atualizar",
        descricao: mensagemErro(err),
        variant: "destructive",
      });
    } finally {
      setClassificando(false);
    }
  }

  async function atribuirAMim() {
    if (!os) return;
    setAtribuindo(true);
    try {
      const at = await ordensServicoApi.atribuir(os.id);
      setOs(at);
      toast({ titulo: "Chamado atribuído a você.", variant: "success" });
    } catch (err) {
      toast({
        titulo: "Não foi possível atribuir",
        descricao: mensagemErro(err),
        variant: "destructive",
      });
    } finally {
      setAtribuindo(false);
    }
  }

  const [eventos, setEventos] = React.useState<EventoChamado[]>([]);
  const [itens, setItens] = React.useState<Item[]>([]);
  const [tecnicos, setTecnicos] = React.useState<Usuario[]>([]);
  const [editAberto, setEditAberto] = React.useState(false);
  const [desdobrarAberto, setDesdobrarAberto] = React.useState(false);
  const [relacionadas, setRelacionadas] = React.useState<OrdemServico[]>([]);
  const [imprimirAberto, setImprimirAberto] = React.useState(false);
  const [excluindo, setExcluindo] = React.useState(false);
  const [processandoExcluir, setProcessandoExcluir] = React.useState(false);

  const carregar = React.useCallback(() => {
    setCarregando(true);
    ordensServicoApi
      .buscarPorId(osId)
      .then((r) => {
        setOs(r);
        setPassos(
          (r.passos ?? []).map((p) => ({
            descricao: p.descricao,
            concluido: p.concluido,
            observacao: p.observacao ?? "",
          }))
        );
      })
      .catch((err) =>
        toast({
          titulo: "Erro ao carregar a OS",
          descricao: mensagemErro(err),
          variant: "destructive",
        })
      )
      .finally(() => setCarregando(false));
    ordensServicoApi
      .eventos(osId)
      .then(setEventos)
      .catch(() => setEventos([]));
    ordensServicoApi
      .relacionadas(osId)
      .then(setRelacionadas)
      .catch(() => setRelacionadas([]));
  }, [osId, toast]);

  React.useEffect(carregar, [carregar]);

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

  async function alterarStatus(novo: string) {
    if (!os || novo === os.status) return;
    setMudandoStatus(true);
    try {
      const atualizada = await ordensServicoApi.definirStatus(os.id, novo);
      setOs(atualizada);
      toast({ titulo: "Status atualizado.", variant: "success" });
    } catch (err) {
      // O backend exige campos conforme a transição: ao iniciar o atendimento
      // (diagnóstico, departamento, técnico, categoria) e ao concluir (solução
      // aplicada). Lista os campos que faltam no toast.
      const campos = camposInvalidos(err);
      const descricao = campos
        ? Object.values(campos).join(" ")
        : mensagemErro(err);
      toast({
        titulo: "Não foi possível alterar o status",
        descricao,
        variant: "destructive",
      });
    } finally {
      setMudandoStatus(false);
    }
  }

  async function salvarChecklist() {
    if (!os) return;
    setSalvandoPassos(true);
    try {
      const atualizada = await ordensServicoApi.salvarPassos(
        os.id,
        passos
          .filter((p) => p.descricao.trim())
          .map((p) => ({
            descricao: p.descricao.trim(),
            concluido: p.concluido,
            observacao: p.observacao.trim(),
          }))
      );
      setOs(atualizada);
      setPassos(
        (atualizada.passos ?? []).map((p) => ({
          descricao: p.descricao,
          concluido: p.concluido,
          observacao: p.observacao ?? "",
        }))
      );
      toast({ titulo: "Checklist salvo.", variant: "success" });
    } catch (err) {
      toast({
        titulo: "Não foi possível salvar o checklist",
        descricao: mensagemErro(err),
        variant: "destructive",
      });
    } finally {
      setSalvandoPassos(false);
    }
  }

  function atualizarPasso(idx: number, patch: Partial<PassoEdit>) {
    setPassos((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, ...patch } : p))
    );
  }
  function removerPasso(idx: number) {
    setPassos((prev) => prev.filter((_, i) => i !== idx));
  }
  function adicionarPasso() {
    setPassos((prev) => [
      ...prev,
      { descricao: "", concluido: false, observacao: "" },
    ]);
  }

  async function confirmarExcluir() {
    if (!os) return;
    setProcessandoExcluir(true);
    try {
      await ordensServicoApi.excluir(os.id);
      toast({ titulo: "OS excluída.", variant: "success" });
      navigate("/manutencao");
    } catch (err) {
      toast({
        titulo: "Não foi possível excluir",
        descricao: mensagemErro(err),
        variant: "destructive",
      });
      setProcessandoExcluir(false);
    }
  }

  async function salvarCampoOS(
    campo: keyof OrdemServicoPayload,
    valor: string
  ) {
    if (!os) return;
    const payload = { ...payloadDaOS(os), [campo]: valor };
    try {
      const atualizada = await ordensServicoApi.atualizar(os.id, payload);
      setOs(atualizada);
      toast({ titulo: "Campo atualizado.", variant: "success" });
    } catch (err) {
      toast({
        titulo: "Não foi possível salvar",
        descricao: mensagemErro(err),
        variant: "destructive",
      });
      throw err; // mantém o editor aberto para o usuário tentar de novo
    }
  }

  if (carregando) return <CarregandoTela texto="Carregando OS..." />;
  if (!os)
    return (
      <div className="py-12 text-center text-muted-foreground">
        Ordem de serviço não encontrada.
      </div>
    );

  const podeExcluir =
    pode("chamados.excluir") &&
    (os.status === "aberta" || os.status === "cancelada");

  // Chamado concluído fica travado para edição (muda o status para reabrir).
  const bloqueado = os.status === "concluida";

  return (
    <div>
      <Button
        variant="ghost"
        size="sm"
        className="mb-2"
        onClick={() => navigate("/manutencao")}
      >
        <ArrowLeft className="h-4 w-4" /> Voltar
      </Button>

      <PageHeader
        titulo={`OS ${os.numero}`}
        descricao={os.equipamento_snapshot}
        acao={
          <>
            <Button variant="outline" onClick={() => setImprimirAberto(true)}>
              <Printer className="h-4 w-4" /> Imprimir
            </Button>
            {!bloqueado && (
              <>
                <Button variant="outline" onClick={() => setEditAberto(true)}>
                  <Pencil className="h-4 w-4" /> Editar
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setDesdobrarAberto(true)}
                >
                  <Layers className="h-4 w-4" /> Add equipamento
                </Button>
              </>
            )}
            {podeExcluir && (
              <Button
                variant="outline"
                onClick={() => setExcluindo(true)}
                className="text-destructive"
              >
                <Trash2 className="h-4 w-4" /> Excluir
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Dados. */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-base">Dados da OS</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <Campo rotulo="Status">
              <div className="flex items-center gap-2">
                <Select
                  value={os.status}
                  onValueChange={alterarStatus}
                  disabled={mudandoStatus}
                >
                  <SelectTrigger className="h-8 w-36">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_OS.map((s) => (
                      <SelectItem key={s.valor} value={s.valor}>
                        {s.rotulo}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {mudandoStatus && <Spinner className="h-4 w-4" />}
              </div>
            </Campo>
            <Campo rotulo="Prioridade">
              <Select
                value={os.prioridade}
                onValueChange={(v) => classificar("prioridade", v)}
                disabled={classificando || bloqueado}
              >
                <SelectTrigger className="h-8 w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRIORIDADES_OS.map((p) => (
                    <SelectItem key={p.valor} value={p.valor}>
                      {p.rotulo}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Campo>
            {(() => {
              const sla = estadoSLA(os);
              if (!sla) return null;
              return (
                <Campo rotulo="SLA">
                  <Badge variant={sla.variante}>{sla.rotulo}</Badge>
                </Campo>
              );
            })()}
            {os.prazo_resolucao_em && (
              <Campo rotulo="Prazo de resolução">
                {formatarData(os.prazo_resolucao_em)}
              </Campo>
            )}
            <Campo rotulo="Equipamento">{os.equipamento_snapshot}</Campo>
            {os.patrimonio_snapshot && (
              <Campo rotulo="Patrimônio">{os.patrimonio_snapshot}</Campo>
            )}
            {os.equipamento_identificacao && (
              <Campo rotulo="Série / ident.">
                {os.equipamento_identificacao}
              </Campo>
            )}
            {os.item_id ? (
              <Campo rotulo="Origem">Item do inventário</Campo>
            ) : (
              <Campo rotulo="Origem">Máquina externa</Campo>
            )}
            <Campo rotulo="Solicitante">
              {os.solicitante?.nome ?? os.solicitante_nome_snapshot ?? "—"}
            </Campo>
            {(os.unidade || os.unidade_nome_snapshot) && (
              <Campo rotulo="Unidade / local">
                {os.unidade?.nome ?? os.unidade_nome_snapshot}
              </Campo>
            )}
            <Campo rotulo="Categoria">
              <Select
                value={os.categoria_chamado_id?.toString() ?? "0"}
                onValueChange={(v) => classificar("categoria", v)}
                disabled={classificando || bloqueado}
              >
                <SelectTrigger className="h-8 w-36">
                  <SelectValue placeholder="—" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">—</SelectItem>
                  {catsChamado.map((c) => (
                    <SelectItem key={c.id} value={c.id.toString()}>
                      {c.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Campo>
            <Campo rotulo="Departamento">
              <Select
                value={os.setor_id?.toString() ?? "0"}
                onValueChange={(v) => classificar("setor", v)}
                disabled={classificando || bloqueado}
              >
                <SelectTrigger className="h-8 w-36">
                  <SelectValue placeholder="—" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">—</SelectItem>
                  {setores.map((s) => (
                    <SelectItem key={s.id} value={s.id.toString()}>
                      {s.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Campo>
            <Campo rotulo="Técnico">
              {os.tecnico?.nome ?? (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7"
                  onClick={atribuirAMim}
                  disabled={atribuindo || bloqueado}
                >
                  {atribuindo ? (
                    <Spinner className="h-3 w-3" />
                  ) : (
                    "Atribuir a mim"
                  )}
                </Button>
              )}
            </Campo>
            <Campo rotulo="Abertura">{formatarData(os.data_abertura)}</Campo>
            {os.data_conclusao && (
              <Campo rotulo="Conclusão">
                {formatarData(os.data_conclusao)}
              </Campo>
            )}
            <Campo rotulo="Aberta por">{os.aberto_por?.nome ?? "—"}</Campo>
            {os.avaliacao_nota != null && (
              <Campo rotulo="Avaliação">
                {"★".repeat(os.avaliacao_nota)}
                {"☆".repeat(5 - os.avaliacao_nota)} ({os.avaliacao_nota}/5)
              </Campo>
            )}
            {relacionadas.length > 0 && (
              <div className="border-t border-border pt-3">
                <p className="mb-1 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Layers className="h-3.5 w-3.5" /> Outras OS deste atendimento
                </p>
                <ul className="space-y-1">
                  {relacionadas.map((r) => (
                    <li key={r.id}>
                      <button
                        type="button"
                        onClick={() => navigate(`/manutencao/${r.id}`)}
                        className="text-left text-sm text-primary hover:underline"
                      >
                        {r.numero} — {r.equipamento_snapshot || "Sem equipamento"}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Defeito/diagnóstico/solução + checklist. */}
        <div className="space-y-6 lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Atendimento</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {bloqueado && (
                <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                  Chamado concluído. Para editar, altere o status (reabre o
                  atendimento).
                </p>
              )}
              <TextoEditavel
                rotulo="Defeito relatado"
                valor={os.defeito_relatado}
                bloqueado={bloqueado}
                onSalvar={(v) => salvarCampoOS("defeito_relatado", v)}
              />
              {os.atributos && os.atributos.length > 0 && (
                <div className="rounded-md border border-border bg-muted/20 p-3">
                  <p className="mb-2 text-xs font-medium text-muted-foreground">
                    Informações da categoria
                  </p>
                  <AtributosChamado atributos={os.atributos} />
                </div>
              )}
              <TextoEditavel
                rotulo="Diagnóstico"
                valor={os.diagnostico}
                bloqueado={bloqueado}
                onSalvar={(v) => salvarCampoOS("diagnostico", v)}
              />
              <TextoEditavel
                rotulo="Solução aplicada"
                valor={os.solucao_aplicada}
                bloqueado={bloqueado}
                onSalvar={(v) => salvarCampoOS("solucao_aplicada", v)}
              />
              {os.avaliacao_comentario && (
                <Texto
                  rotulo="Comentário da avaliação"
                  valor={os.avaliacao_comentario}
                />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <button
                type="button"
                onClick={() => setChecklistAberto((v) => !v)}
                className="flex items-center gap-2 text-left"
                aria-expanded={checklistAberto}
              >
                {checklistAberto ? (
                  <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                )}
                <CardTitle className="text-base">
                  Checklist de procedimentos
                </CardTitle>
                <span className="text-xs text-muted-foreground">
                  ({passos.filter((p) => p.concluido).length}/{passos.length})
                </span>
              </button>
              {checklistAberto && (
                <Button
                  size="sm"
                  onClick={salvarChecklist}
                  disabled={salvandoPassos || bloqueado}
                >
                  {salvandoPassos ? (
                    <Spinner className="h-4 w-4" />
                  ) : (
                    "Salvar checklist"
                  )}
                </Button>
              )}
            </CardHeader>
            {checklistAberto && (
            <CardContent className="space-y-2">
              {passos.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  Nenhum passo. Adicione procedimentos abaixo.
                </p>
              )}
              {passos.map((p, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2 rounded-md border border-border p-2"
                >
                  <input
                    type="checkbox"
                    className="mt-2.5 h-4 w-4 shrink-0"
                    checked={p.concluido}
                    onChange={(e) =>
                      atualizarPasso(idx, { concluido: e.target.checked })
                    }
                  />
                  <div className="flex-1 space-y-1">
                    <Input
                      value={p.descricao}
                      onChange={(e) =>
                        atualizarPasso(idx, { descricao: e.target.value })
                      }
                      placeholder="Descrição do procedimento"
                    />
                    <Input
                      value={p.observacao}
                      onChange={(e) =>
                        atualizarPasso(idx, { observacao: e.target.value })
                      }
                      placeholder="Observação (opcional)"
                      className="text-xs"
                    />
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => removerPasso(idx)}
                    aria-label="Remover passo"
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))}
              <Button variant="outline" size="sm" onClick={adicionarPasso}>
                <Plus className="h-4 w-4" /> Adicionar passo
              </Button>
            </CardContent>
            )}
          </Card>

          {eventos.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Linha do tempo</CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="relative space-y-4 border-l border-border pl-4">
                  {eventos.map((ev) => (
                    <li key={ev.id} className="relative">
                      <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-primary" />
                      <p className="text-sm text-foreground">{ev.descricao}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatarDataHora(ev.criado_em)}
                        {ev.autor_nome ? ` · ${ev.autor_nome}` : ""}
                      </p>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Chat — coluna fixa (sticky): sempre visível enquanto o resto rola. */}
        <div className="lg:sticky lg:top-4 lg:col-span-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Conversa com o solicitante
              </CardTitle>
            </CardHeader>
            <CardContent>
              {WHATSAPP_ATIVO &&
                (os.solicitante_contato?.trim() ? (
                  <>
                    <JanelaWhatsApp em={os.ultima_msg_solicitante_em} />
                    <EnviarTemplateWhatsApp
                      osId={os.id}
                      em={os.ultima_msg_solicitante_em}
                      numero={os.numero}
                      tecnico={os.tecnico?.nome ?? ""}
                    />
                  </>
                ) : (
                  <ChamarContatoWhatsApp
                    osId={os.id}
                    nomePadrao={
                      os.solicitante?.nome ?? os.solicitante_nome_snapshot ?? ""
                    }
                    onDefinido={carregar}
                  />
                ))}
              <ConversaChamado osId={os.id} modo="equipe" />
            </CardContent>
          </Card>
        </div>
      </div>

      <OrdemServicoForm
        aberto={editAberto}
        ordem={os}
        itens={itens}
        setores={setores}
        servidores={servidores}
        unidades={unidades}
        tecnicos={tecnicos}
        usuarioAtual={usuario}
        onFechar={() => setEditAberto(false)}
        onSalvo={() => {
          setEditAberto(false);
          carregar();
        }}
      />

      <DesdobrarOSDialog
        aberto={desdobrarAberto}
        osId={os.id}
        numeroOrigem={os.numero}
        itens={itens}
        onFechar={() => setDesdobrarAberto(false)}
        onCriada={(nova) => {
          setDesdobrarAberto(false);
          navigate(`/manutencao/${nova.id}`);
        }}
      />

      <ImprimirDialog
        aberto={imprimirAberto}
        os={os}
        onFechar={() => setImprimirAberto(false)}
      />

      <ConfirmDialog
        aberto={excluindo}
        titulo="Excluir ordem de serviço"
        descricao={`Deseja excluir a OS ${os.numero}? Esta ação não pode ser desfeita.`}
        textoConfirmar="Excluir"
        destrutivo
        processando={processandoExcluir}
        onConfirmar={confirmarExcluir}
        onCancelar={() => setExcluindo(false)}
      />
    </div>
  );
}

// ImprimirDialog gera o PDF, permitindo acrescentar passos extras só na
// impressão (um por linha), sem alterar o checklist salvo.
function ImprimirDialog({
  aberto,
  os,
  onFechar,
}: {
  aberto: boolean;
  os: OrdemServico;
  onFechar: () => void;
}) {
  const { toast } = useToast();
  const [extras, setExtras] = React.useState("");
  const [baixando, setBaixando] = React.useState(false);

  React.useEffect(() => {
    if (aberto) setExtras("");
  }, [aberto]);

  async function baixar() {
    // Abre a aba de forma síncrona (ainda no gesto do clique) para evitar
    // bloqueio de popup. Em HTTP (contexto inseguro) o download direto de blob
    // é bloqueado pelo navegador; por isso exibimos o PDF numa nova aba para
    // visualizar/imprimir/salvar. Se o popup for bloqueado, cai no download.
    const aba = window.open("", "_blank");
    setBaixando(true);
    try {
      const linhas = extras
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);
      const blob = await ordensServicoApi.baixarDocumento(os.id, linhas);
      const url = window.URL.createObjectURL(blob);
      if (aba) {
        aba.location.href = url;
      } else {
        baixarBlob(blob, `ordem-servico-${os.numero}.pdf`);
      }
      window.setTimeout(() => window.URL.revokeObjectURL(url), 60000);
      onFechar();
    } catch (err) {
      if (aba) aba.close();
      toast({
        titulo: "Não foi possível gerar o documento",
        descricao: mensagemErro(err),
        variant: "destructive",
      });
    } finally {
      setBaixando(false);
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={(o) => !o && onFechar()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Imprimir documento da OS</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            O documento inclui os dados da OS e o checklist salvo. Você pode
            acrescentar passos extras abaixo (um por linha) — eles saem apenas
            neste documento, sem alterar o checklist salvo.
          </p>
          <FormField label="Passos extras (um por linha)">
            <Textarea
              value={extras}
              onChange={(e) => setExtras(e.target.value)}
              placeholder={"Ex.: Trocar pasta térmica\nSubstituir bateria CMOS"}
              rows={4}
            />
          </FormField>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onFechar}>
            Cancelar
          </Button>
          <Button onClick={baixar} disabled={baixando}>
            {baixando ? <Spinner className="h-4 w-4" /> : "Baixar PDF"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Campo({
  rotulo,
  children,
}: {
  rotulo: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border/60 pb-2 last:border-0">
      <span className="text-muted-foreground">{rotulo}</span>
      <span className="text-right font-medium text-foreground">{children}</span>
    </div>
  );
}

// ChamarContatoWhatsApp aparece em chamados SEM contato (ex.: abertos
// manualmente). Define o telefone/WhatsApp do solicitante e habilita a conversa
// (depois disso a equipe inicia com um template).
function ChamarContatoWhatsApp({
  osId,
  nomePadrao,
  onDefinido,
}: {
  osId: number;
  nomePadrao: string;
  onDefinido: () => void;
}) {
  const { toast } = useToast();
  const [aberto, setAberto] = React.useState(false);
  const [contato, setContato] = React.useState("");
  const [nome, setNome] = React.useState(nomePadrao);
  const [salvando, setSalvando] = React.useState(false);

  async function salvar() {
    if (!contato.trim()) {
      toast({ titulo: "Informe o telefone/WhatsApp.", variant: "destructive" });
      return;
    }
    setSalvando(true);
    try {
      await ordensServicoApi.definirContato(osId, {
        contato: contato.trim(),
        nome: nome.trim() || undefined,
      });
      toast({ titulo: "Contato definido.", variant: "success" });
      setAberto(false);
      onDefinido();
    } catch (err) {
      toast({
        titulo: "Não foi possível definir o contato",
        descricao: mensagemErro(err),
        variant: "destructive",
      });
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="mb-2">
      <Button size="sm" variant="outline" onClick={() => setAberto(true)}>
        <MessageCircle className="h-4 w-4" /> Chamar contato no WhatsApp
      </Button>
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Chamar contato no WhatsApp</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <FormField label="Telefone / WhatsApp" htmlFor="ct-fone">
              <Input
                id="ct-fone"
                value={contato}
                onChange={(e) => setContato(e.target.value)}
                placeholder="Ex.: 5544999998888 (com DDI e DDD)"
              />
            </FormField>
            <FormField label="Nome do contato (opcional)" htmlFor="ct-nome">
              <Input
                id="ct-nome"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
              />
            </FormField>
            <p className="text-xs text-muted-foreground">
              Depois de definir, use "Enviar por template" para iniciar a conversa
              (fora da janela de 24h, o WhatsApp exige template aprovado).
            </p>
          </div>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAberto(false)}
            >
              Cancelar
            </Button>
            <Button onClick={salvar} disabled={salvando}>
              {salvando ? <Spinner className="h-4 w-4" /> : "Definir contato"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Template aprovado padrão para avisar o contato que o chamado foi atribuído /
// está em atendimento. Params: {{1}} = nº do chamado, {{2}} = técnico.
const TEMPLATE_ATRIBUIDO = "chamado_atribuido";

// EnviarTemplateWhatsApp mostra, quando a janela de 24h está FECHADA, um botão
// para disparar um template aprovado (único jeito de falar com a pessoa fora da
// janela).
function EnviarTemplateWhatsApp({
  osId,
  em,
  numero,
  tecnico,
}: {
  osId: number;
  em?: string | null;
  numero?: string;
  tecnico?: string;
}) {
  const { toast } = useToast();
  const fechada = em
    ? Date.now() >= new Date(em).getTime() + 24 * 60 * 60 * 1000
    : true;
  const [aberto, setAberto] = React.useState(false);
  const [nome, setNome] = React.useState(TEMPLATE_ATRIBUIDO);
  // Pré-preenche os parâmetros comuns ({{1}} = nº do chamado, {{2}} = técnico).
  const [params, setParams] = React.useState(
    [numero ?? "", tecnico ?? ""].join(", ")
  );
  const [enviando, setEnviando] = React.useState(false);

  // Ao abrir, re-sincroniza os params com os dados atuais da OS.
  React.useEffect(() => {
    if (aberto) setParams([numero ?? "", tecnico ?? ""].join(", "));
  }, [aberto, numero, tecnico]);

  if (!fechada) return null;

  async function enviar() {
    if (!nome.trim()) {
      toast({ titulo: "Informe o nome do template.", variant: "destructive" });
      return;
    }
    setEnviando(true);
    try {
      await ordensServicoApi.enviarTemplate(osId, {
        template: nome.trim(),
        params: params
          .split(",")
          .map((p) => p.trim())
          .filter(Boolean),
      });
      toast({ titulo: "Template enviado.", variant: "success" });
      setAberto(false);
    } catch (err) {
      toast({
        titulo: "Não foi possível enviar",
        descricao: mensagemErro(err),
        variant: "destructive",
      });
    } finally {
      setEnviando(false);
    }
  }

  // Um clique: avisa o contato que o chamado está em atendimento (template
  // "chamado_atribuido": {{1}} = nº do chamado, {{2}} = técnico).
  async function avisarAtribuido() {
    if (!tecnico?.trim()) {
      toast({
        titulo: "Atribua um técnico antes de avisar.",
        variant: "destructive",
      });
      return;
    }
    setEnviando(true);
    try {
      await ordensServicoApi.enviarTemplate(osId, {
        template: TEMPLATE_ATRIBUIDO,
        params: [numero ?? "", tecnico ?? ""],
      });
      toast({ titulo: "Aviso enviado ao contato.", variant: "success" });
    } catch (err) {
      toast({
        titulo: "Não foi possível enviar",
        descricao: mensagemErro(err),
        variant: "destructive",
      });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="mb-2 flex flex-wrap gap-2">
      <Button size="sm" onClick={avisarAtribuido} disabled={enviando}>
        {enviando ? (
          <Spinner className="h-4 w-4" />
        ) : (
          "Avisar início do atendimento"
        )}
      </Button>
      <Button size="sm" variant="outline" onClick={() => setAberto(true)}>
        Outro template
      </Button>
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enviar template aprovado</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <FormField label="Nome do template" htmlFor="tpl-nome">
              <Input
                id="tpl-nome"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex.: retomada_atendimento"
              />
            </FormField>
            <FormField label="Parâmetros (separados por vírgula)" htmlFor="tpl-params">
              <Input
                id="tpl-params"
                value={params}
                onChange={(e) => setParams(e.target.value)}
                placeholder="Ex.: João, OS-2026-0123"
              />
            </FormField>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setAberto(false)}>
              Cancelar
            </Button>
            <Button onClick={enviar} disabled={enviando}>
              {enviando ? <Spinner className="h-4 w-4" /> : "Enviar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// JanelaWhatsApp mostra se a janela de 24h do WhatsApp está aberta (texto livre)
// ou fechada (exige template aprovado).
function JanelaWhatsApp({ em }: { em?: string | null }) {
  const aberta = em
    ? Date.now() < new Date(em).getTime() + 24 * 60 * 60 * 1000
    : false;
  const expira = em
    ? new Date(new Date(em).getTime() + 24 * 60 * 60 * 1000)
    : null;
  return (
    <div
      className={
        aberta
          ? "mb-2 rounded-md border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-800"
          : "mb-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs text-amber-800"
      }
    >
      {aberta ? (
        <>
          🟢 Janela do WhatsApp <strong>aberta</strong>
          {expira &&
            ` até ${expira.toLocaleTimeString("pt-BR", {
              hour: "2-digit",
              minute: "2-digit",
            })}`}{" "}
          — pode responder com texto livre.
        </>
      ) : (
        <>
          🟡 Fora da janela de 24h — o WhatsApp só aceita <strong>template
          aprovado</strong> até a pessoa responder de novo.
        </>
      )}
    </div>
  );
}

function Texto({ rotulo, valor }: { rotulo: string; valor?: string }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {rotulo}
      </p>
      <p className="whitespace-pre-wrap text-foreground">
        {valor?.trim() ? valor : "—"}
      </p>
    </div>
  );
}

// Texto com edição inline: lápis ao lado do rótulo abre um campo para editar
// aquele campo sem abrir o diálogo de edição completo.
function TextoEditavel({
  rotulo,
  valor,
  bloqueado,
  onSalvar,
}: {
  rotulo: string;
  valor?: string;
  bloqueado?: boolean;
  onSalvar: (valor: string) => Promise<void>;
}) {
  const [editando, setEditando] = React.useState(false);
  const [texto, setTexto] = React.useState(valor ?? "");
  const [salvando, setSalvando] = React.useState(false);

  async function salvar() {
    setSalvando(true);
    try {
      await onSalvar(texto.trim());
      setEditando(false);
    } catch {
      /* erro já notificado pelo pai; mantém aberto */
    } finally {
      setSalvando(false);
    }
  }

  if (editando) {
    return (
      <div>
        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {rotulo}
        </p>
        <Textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          rows={3}
          autoFocus
        />
        <div className="mt-1 flex gap-2">
          <Button size="sm" onClick={salvar} disabled={salvando}>
            {salvando ? <Spinner className="h-4 w-4" /> : "Salvar"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setEditando(false)}
            disabled={salvando}
          >
            Cancelar
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {rotulo}
        {!bloqueado && (
          <button
            type="button"
            onClick={() => {
              setTexto(valor ?? "");
              setEditando(true);
            }}
            className="text-muted-foreground/70 transition hover:text-foreground"
            aria-label={`Editar ${rotulo}`}
            title={`Editar ${rotulo}`}
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
        )}
      </p>
      <p className="whitespace-pre-wrap text-foreground">
        {valor?.trim() ? valor : "—"}
      </p>
    </div>
  );
}
