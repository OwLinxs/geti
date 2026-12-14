import { api } from "./client";
import type {
  Categoria,
  CategoriaPayload,
  CampoCategoria,
  CampoCategoriaPayload,
  CampoCategoriaChamado,
  Item,
  ItemPayload,
  ArtigoConhecimento,
  ArtigoConhecimentoPayload,
  CategoriaChamado,
  CategoriaChamadoPayload,
  ConfigChamados,
  EventoTimeline,
  ItemFoto,
  Notificacao,
  RespostaRapida,
  RespostaRapidaPayload,
  EquipamentoReservavel,
  MensagemChamado,
  Contrato,
  ContratoPayload,
  Fornecedor,
  FornecedorPayload,
  Reserva,
  ReservaPayload,
  Perfil,
  Movimentacao,
  MovimentacaoPayload,
  OrdemServico,
  OrdemServicoPayload,
  PassoPayload,
  RegistroAuditoria,
  RespostaPaginada,
  ResultadoImportacao,
  ResultadoLogin,
  ResultadoMovimentacao,
  Servidor,
  ServidorPayload,
  Setor,
  SetorPayload,
  Unidade,
  UnidadePayload,
  TermoPayload,
  TermoResponsabilidade,
  Usuario,
  UsuarioPayload,
  Permissao,
  EstadoPermissoes,
} from "@/types";

// ===== Autenticação =====
export const authApi = {
  login: (email: string, senha: string) =>
    api.post<ResultadoLogin>("/auth/login", { email, senha }).then((r) => r.data),
  registrar: (nome: string, email: string, senha: string) =>
    api
      .post<ResultadoLogin>("/auth/registrar", { nome, email, senha })
      .then((r) => r.data),
  euMesmo: () => api.get<Usuario>("/auth/eu").then((r) => r.data),
};

// ===== Notificações in-app (sino) =====
export const notificacoesApi = {
  listar: (apenasNaoLidas = false, limite = 30) =>
    api
      .get<{ dados: Notificacao[]; nao_lidas: number }>("/notificacoes", {
        params: limpar({ nao_lidas: apenasNaoLidas ? "true" : "", limite }),
      })
      .then((r) => r.data),
  contarNaoLidas: () =>
    api
      .get<{ nao_lidas: number }>("/notificacoes/nao-lidas")
      .then((r) => r.data.nao_lidas),
  marcarLida: (id: number) =>
    api.patch(`/notificacoes/${id}/lida`).then(() => undefined),
  marcarTodasLidas: () =>
    api.patch("/notificacoes/lidas").then(() => undefined),
  // Marca lidas todas as notificações de um chamado (ao abrir a conversa).
  marcarLidasPorRecurso: (recursoId: number) =>
    api
      .patch("/notificacoes/por-recurso", null, {
        params: { recurso_id: recursoId },
      })
      .then(() => undefined),
};

// ===== Configuração do módulo de chamados (admin) =====
export const configChamadosApi = {
  obter: () => api.get<ConfigChamados>("/config/chamados").then((r) => r.data),
  salvar: (c: ConfigChamados) =>
    api.put<ConfigChamados>("/config/chamados", c).then((r) => r.data),
};

// ===== Respostas rápidas (templates de chat) =====
export const respostasRapidasApi = {
  listar: (apenasAtivas = false) =>
    api
      .get<RespostaRapida[]>("/respostas-rapidas", {
        params: apenasAtivas ? { ativas: "true" } : {},
      })
      .then((r) => r.data),
  criar: (p: RespostaRapidaPayload) =>
    api.post<RespostaRapida>("/respostas-rapidas", p).then((r) => r.data),
  atualizar: (id: number, p: RespostaRapidaPayload) =>
    api.put<RespostaRapida>(`/respostas-rapidas/${id}`, p).then((r) => r.data),
  excluir: (id: number) =>
    api.delete(`/respostas-rapidas/${id}`).then(() => undefined),
};

// ===== Categorias de chamado (configurável) =====
export const categoriasChamadoApi = {
  listar: (apenasAtivas = false) =>
    api
      .get<CategoriaChamado[]>("/categorias-chamado", {
        params: apenasAtivas ? { ativas: "true" } : {},
      })
      .then((r) => r.data),
  criar: (p: CategoriaChamadoPayload) =>
    api.post<CategoriaChamado>("/categorias-chamado", p).then((r) => r.data),
  atualizar: (id: number, p: CategoriaChamadoPayload) =>
    api
      .put<CategoriaChamado>(`/categorias-chamado/${id}`, p)
      .then((r) => r.data),
  excluir: (id: number) =>
    api.delete(`/categorias-chamado/${id}`).then(() => undefined),

  // Campos customizados preenchidos na abertura do chamado.
  listarCampos: (categoriaId: number) =>
    api
      .get<CampoCategoriaChamado[]>(`/categorias-chamado/${categoriaId}/campos`)
      .then((r) => r.data),
  criarCampo: (categoriaId: number, p: CampoCategoriaPayload) =>
    api
      .post<CampoCategoriaChamado>(
        `/categorias-chamado/${categoriaId}/campos`,
        p
      )
      .then((r) => r.data),
  atualizarCampo: (
    categoriaId: number,
    campoId: number,
    p: CampoCategoriaPayload
  ) =>
    api
      .put<CampoCategoriaChamado>(
        `/categorias-chamado/${categoriaId}/campos/${campoId}`,
        p
      )
      .then((r) => r.data),
  removerCampo: (categoriaId: number, campoId: number) =>
    api
      .delete(`/categorias-chamado/${categoriaId}/campos/${campoId}`)
      .then(() => undefined),
};

// ===== Portal do solicitante (meus chamados) =====
// Valor de um campo customizado enviado na abertura do chamado.
export interface AtributoChamadoPayload {
  campo_id: number;
  valor: string;
}

export interface AbrirChamadoPayload {
  assunto: string;
  defeito_relatado: string;
  equipamento_descricao?: string;
  categoria_chamado_id?: number | null;
  prioridade?: string;
  atributos?: AtributoChamadoPayload[];
}

export const portalApi = {
  listar: (f: { status?: string; pagina?: number; tamanho?: number } = {}) =>
    api
      .get<RespostaPaginada<OrdemServico>>("/meus-chamados", { params: limpar(f) })
      .then((r) => r.data),
  abrir: (p: AbrirChamadoPayload) =>
    api.post<OrdemServico>("/meus-chamados", p).then((r) => r.data),
  buscarPorId: (id: number) =>
    api.get<OrdemServico>(`/meus-chamados/${id}`).then((r) => r.data),
  // Base de conhecimento visível ao solicitante (só publicados).
  ajudaListar: (q?: string) =>
    api
      .get<{ dados: ArtigoConhecimento[]; total: number }>(
        "/portal/conhecimento",
        { params: limpar({ q }) }
      )
      .then((r) => r.data),
  ajudaArtigo: (id: number) =>
    api
      .get<ArtigoConhecimento>(`/portal/conhecimento/${id}`)
      .then((r) => r.data),
  avaliar: (id: number, nota: number, comentario: string) =>
    api
      .post<OrdemServico>(`/meus-chamados/${id}/avaliacao`, { nota, comentario })
      .then((r) => r.data),
  reabrir: (id: number, motivo: string) =>
    api
      .post<OrdemServico>(`/meus-chamados/${id}/reabrir`, { motivo })
      .then((r) => r.data),
};

// ===== Conversa do chamado (equipe usa "ordens-servico"; solicitante "meus-chamados") =====
export type BaseChamado = "ordens-servico" | "meus-chamados";

export const chamadoMensagensApi = {
  listar: (base: BaseChamado, osId: number) =>
    api
      .get<MensagemChamado[]>(`/${base}/${osId}/mensagens`)
      .then((r) => r.data),
  enviar: (
    base: BaseChamado,
    osId: number,
    dados: { texto: string; interna?: boolean; arquivo?: File | null }
  ) => {
    const form = new FormData();
    form.append("texto", dados.texto);
    if (dados.interna) form.append("interna", "true");
    if (dados.arquivo) form.append("arquivo", dados.arquivo);
    return api
      .post<MensagemChamado>(`/${base}/${osId}/mensagens`, form, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data);
  },
  baixarAnexo: (base: BaseChamado, osId: number, msgId: number) =>
    api
      .get(`/${base}/${osId}/mensagens/${msgId}/anexo`, { responseType: "blob" })
      .then((r) => r.data as Blob),
};

// ChamadoMensagens é o contrato que a ConversaChamado consome, já amarrado a uma
// OS e a um client. Permite injetar o realm (equipe/portal/portal-servidor).
export interface ChamadoMensagens {
  listar: (osId: number) => Promise<MensagemChamado[]>;
  enviar: (
    osId: number,
    dados: { texto: string; interna?: boolean; arquivo?: File | null }
  ) => Promise<MensagemChamado>;
  baixarAnexo: (osId: number, msgId: number) => Promise<Blob>;
}

// mensagensDeBase adapta o chamadoMensagensApi (client da equipe/usuário) ao
// contrato ChamadoMensagens.
export function mensagensDeBase(base: BaseChamado): ChamadoMensagens {
  return {
    listar: (osId) => chamadoMensagensApi.listar(base, osId),
    enviar: (osId, dados) => chamadoMensagensApi.enviar(base, osId, dados),
    baixarAnexo: (osId, msgId) =>
      chamadoMensagensApi.baixarAnexo(base, osId, msgId),
  };
}

// ===== Categorias =====
export const categoriasApi = {
  listar: () => api.get<Categoria[]>("/categorias").then((r) => r.data),
  criar: (p: CategoriaPayload) =>
    api.post<Categoria>("/categorias", p).then((r) => r.data),
  atualizar: (id: number, p: CategoriaPayload) =>
    api.put<Categoria>(`/categorias/${id}`, p).then((r) => r.data),
  remover: (id: number) => api.delete(`/categorias/${id}`).then(() => undefined),

  // Campos customizados (atributos) por categoria.
  listarCampos: (categoriaId: number) =>
    api
      .get<CampoCategoria[]>(`/categorias/${categoriaId}/campos`)
      .then((r) => r.data),
  criarCampo: (categoriaId: number, p: CampoCategoriaPayload) =>
    api
      .post<CampoCategoria>(`/categorias/${categoriaId}/campos`, p)
      .then((r) => r.data),
  atualizarCampo: (
    categoriaId: number,
    campoId: number,
    p: CampoCategoriaPayload
  ) =>
    api
      .put<CampoCategoria>(`/categorias/${categoriaId}/campos/${campoId}`, p)
      .then((r) => r.data),
  removerCampo: (categoriaId: number, campoId: number) =>
    api
      .delete(`/categorias/${categoriaId}/campos/${campoId}`)
      .then(() => undefined),
};

// ===== Setores =====
export const setoresApi = {
  listar: () => api.get<Setor[]>("/setores").then((r) => r.data),
  criar: (p: SetorPayload) => api.post<Setor>("/setores", p).then((r) => r.data),
  atualizar: (id: number, p: SetorPayload) =>
    api.put<Setor>(`/setores/${id}`, p).then((r) => r.data),
  remover: (id: number) => api.delete(`/setores/${id}`).then(() => undefined),
};

// ===== Unidades (locais de origem dos chamados) =====
export const unidadesApi = {
  // apenasAtivas=true filtra desativadas (abertura de chamado).
  listar: (apenasAtivas = false) =>
    api
      .get<Unidade[]>("/unidades", apenasAtivas ? { params: { ativas: 1 } } : undefined)
      .then((r) => r.data),
  criar: (p: UnidadePayload) =>
    api.post<Unidade>("/unidades", p).then((r) => r.data),
  atualizar: (id: number, p: UnidadePayload) =>
    api.put<Unidade>(`/unidades/${id}`, p).then((r) => r.data),
  remover: (id: number) => api.delete(`/unidades/${id}`).then(() => undefined),
};

// ===== Servidores =====
export const servidoresApi = {
  listar: () => api.get<Servidor[]>("/servidores").then((r) => r.data),
  criar: (p: ServidorPayload) =>
    api.post<Servidor>("/servidores", p).then((r) => r.data),
  atualizar: (id: number, p: ServidorPayload) =>
    api.put<Servidor>(`/servidores/${id}`, p).then((r) => r.data),
  remover: (id: number) => api.delete(`/servidores/${id}`).then(() => undefined),
  // Reseta a senha do portal do servidor (força novo primeiro acesso).
  resetarSenhaPortal: (id: number) =>
    api
      .post<Servidor>(`/servidores/${id}/resetar-senha-portal`)
      .then((r) => r.data),

  // Importação em massa via CSV. validar=true faz apenas simulação (dry-run).
  importar: (arquivo: File, validar: boolean) => {
    const form = new FormData();
    form.append("arquivo", arquivo);
    return api
      .post<ResultadoImportacao>("/servidores/importar", form, {
        params: validar ? { validar: "true" } : {},
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data);
  },
  baixarModeloCsv: () =>
    api
      .get("/servidores/modelo-csv", { responseType: "blob" })
      .then((r) => r.data as Blob),
};

// ===== Itens =====
export interface FiltroItens {
  tipo?: "consumo" | "patrimonio";
  q?: string;
  categoria_id?: number;
  setor_id?: number;
  responsavel_id?: number;
  estado?: string;
  baixado?: boolean;
  abaixo_minimo?: boolean;
  lote?: string;
  sem_patrimonio?: boolean;
  sem_setor?: boolean;
  pagina?: number;
  tamanho?: number;
}

export interface LoteItensPayload {
  descricao: string;
  categoria_id: number;
  marca: string;
  modelo: string;
  estado_conservacao: Item["estado_conservacao"];
  unidades: number;
  setor_id?: number | null;
  data_aquisicao?: string | null;
  valor?: number | null;
}

export interface ResultadoLoteItens {
  lote_codigo: string;
  quantidade: number;
  ids: number[];
}

export const itensApi = {
  listar: (f: FiltroItens = {}) =>
    api
      .get<RespostaPaginada<Item>>("/itens", { params: limpar(f) })
      .then((r) => r.data),
  buscarPorId: (id: number) =>
    api.get<Item>(`/itens/${id}`).then((r) => r.data),
  criar: (p: ItemPayload) => api.post<Item>("/itens", p).then((r) => r.data),
  criarLote: (p: LoteItensPayload) =>
    api.post<ResultadoLoteItens>("/itens/lote", p).then((r) => r.data),
  atualizar: (id: number, p: ItemPayload) =>
    api.put<Item>(`/itens/${id}`, p).then((r) => r.data),
  historico: (id: number) =>
    api.get<Movimentacao[]>(`/itens/${id}/historico`).then((r) => r.data),
  timeline: (id: number) =>
    api.get<EventoTimeline[]>(`/itens/${id}/timeline`).then((r) => r.data),
  alertasEstoqueBaixo: () =>
    api.get<Item[]>("/itens/alertas/estoque-baixo").then((r) => r.data),
  excluir: (id: number) => api.delete(`/itens/${id}`).then(() => undefined),

  // Importação em massa via CSV. validar=true faz apenas simulação (dry-run).
  importar: (arquivo: File, validar: boolean) => {
    const form = new FormData();
    form.append("arquivo", arquivo);
    return api
      .post<ResultadoImportacao>("/itens/importar", form, {
        params: validar ? { validar: "true" } : {},
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data);
  },
  baixarModeloCsv: () =>
    api
      .get("/itens/modelo-csv", { responseType: "blob" })
      .then((r) => r.data as Blob),
  definirReservavel: (id: number, reservavel: boolean) =>
    api
      .patch<Item>(`/itens/${id}/reservavel`, { reservavel })
      .then((r) => r.data),

  // Fotos do item (ex.: foto do tombamento).
  fotos: (id: number) =>
    api.get<ItemFoto[]>(`/itens/${id}/fotos`).then((r) => r.data),
  adicionarFoto: (id: number, arquivo: File, legenda?: string) => {
    const form = new FormData();
    form.append("arquivo", arquivo);
    if (legenda) form.append("legenda", legenda);
    return api
      .post<ItemFoto>(`/itens/${id}/fotos`, form, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data);
  },
  excluirFoto: (id: number, fotoId: number) =>
    api.delete(`/itens/${id}/fotos/${fotoId}`).then(() => undefined),
};

// ===== Movimentações =====
export interface FiltroMovimentacoes {
  item_id?: number;
  tipo?: string;
  data_inicio?: string;
  data_fim?: string;
  pagina?: number;
  tamanho?: number;
}

export const movimentacoesApi = {
  listar: (f: FiltroMovimentacoes = {}) =>
    api
      .get<RespostaPaginada<Movimentacao>>("/movimentacoes", { params: limpar(f) })
      .then((r) => r.data),
  registrar: (p: MovimentacaoPayload) =>
    api.post<ResultadoMovimentacao>("/movimentacoes", p).then((r) => r.data),
};

// ===== Termos de responsabilidade =====
export const termosApi = {
  listar: () =>
    api.get<TermoResponsabilidade[]>("/termos").then((r) => r.data),
  buscarPorId: (id: number) =>
    api.get<TermoResponsabilidade>(`/termos/${id}`).then((r) => r.data),
  emitir: (p: TermoPayload) =>
    api.post<TermoResponsabilidade>("/termos", p).then((r) => r.data),
  pdfUrl: (id: number) => `/termos/${id}/pdf`,
  baixarPdf: (id: number) =>
    api
      .get(`/termos/${id}/pdf`, { responseType: "blob" })
      .then((r) => r.data as Blob),
};

// ===== Manutenção / Ordens de serviço =====
export interface FiltroOrdensServico {
  status?: string;
  tecnico_id?: number;
  q?: string;
  de?: string;
  ate?: string;
  pagina?: number;
  tamanho?: number;
}

// Web Push (notificações aos técnicos no navegador/PWA).
export const pushApi = {
  chavePublica: () =>
    api
      .get<{ habilitado: boolean; chave_publica: string }>(
        "/push/chave-publica"
      )
      .then((r) => r.data),
  inscrever: (sub: PushSubscriptionJSON) =>
    api.post("/push/inscrever", sub).then(() => undefined),
  desinscrever: (endpoint: string) =>
    api.post("/push/desinscrever", { endpoint }).then(() => undefined),
};

export const ordensServicoApi = {
  listar: (f: FiltroOrdensServico = {}) =>
    api
      .get<RespostaPaginada<OrdemServico>>("/ordens-servico", {
        params: limpar(f),
      })
      .then((r) => r.data),
  buscarPorId: (id: number) =>
    api.get<OrdemServico>(`/ordens-servico/${id}`).then((r) => r.data),
  criar: (p: OrdemServicoPayload) =>
    api.post<OrdemServico>("/ordens-servico", p).then((r) => r.data),
  atualizar: (id: number, p: OrdemServicoPayload) =>
    api.put<OrdemServico>(`/ordens-servico/${id}`, p).then((r) => r.data),
  definirStatus: (id: number, status: string) =>
    api
      .patch<OrdemServico>(`/ordens-servico/${id}/status`, { status })
      .then((r) => r.data),
  atribuir: (id: number, tecnico_id?: number | null) =>
    api
      .patch<OrdemServico>(`/ordens-servico/${id}/atribuir`, { tecnico_id })
      .then((r) => r.data),
  classificar: (
    id: number,
    dados: {
      setor_id?: number | null;
      categoria_chamado_id?: number | null;
      prioridade?: string;
    }
  ) =>
    api
      .patch<OrdemServico>(`/ordens-servico/${id}/classificacao`, dados)
      .then((r) => r.data),
  enviarTemplate: (id: number, dados: { template: string; params: string[] }) =>
    api.post(`/ordens-servico/${id}/template`, dados).then((r) => r.data),
  definirContato: (id: number, dados: { contato: string; nome?: string }) =>
    api
      .patch<OrdemServico>(`/ordens-servico/${id}/contato`, dados)
      .then((r) => r.data),
  exportar: (f: FiltroOrdensServico = {}) =>
    api
      .get("/ordens-servico/exportar", {
        params: limpar(f),
        responseType: "blob",
      })
      .then((r) => r.data as Blob),
  salvarPassos: (id: number, passos: PassoPayload[]) =>
    api
      .put<OrdemServico>(`/ordens-servico/${id}/passos`, { passos })
      .then((r) => r.data),
  dashboard: () =>
    api
      .get<import("@/types").DashboardChamados>("/ordens-servico/dashboard")
      .then((r) => r.data),
  eventos: (id: number) =>
    api
      .get<import("@/types").EventoChamado[]>(`/ordens-servico/${id}/eventos`)
      .then((r) => r.data),
  relacionadas: (id: number) =>
    api
      .get<OrdemServico[]>(`/ordens-servico/${id}/relacionadas`)
      .then((r) => r.data),
  desdobrar: (
    id: number,
    dados: {
      item_id?: number;
      equipamento_descricao?: string;
      equipamento_identificacao?: string;
      defeito_relatado?: string;
    }
  ) =>
    api
      .post<OrdemServico>(`/ordens-servico/${id}/desdobrar`, dados)
      .then((r) => r.data),
  baixarDocumento: (id: number, passos_extra: string[] = []) =>
    api
      .post(
        `/ordens-servico/${id}/documento`,
        { passos_extra },
        { responseType: "blob" }
      )
      .then((r) => r.data as Blob),
  excluir: (id: number) =>
    api.delete(`/ordens-servico/${id}`).then(() => undefined),
};

// ===== Base de conhecimento =====
export interface FiltroConhecimento {
  q?: string;
  categoria?: string;
  publicado?: boolean;
  pagina?: number;
  tamanho?: number;
}

export const conhecimentoApi = {
  listar: (f: FiltroConhecimento = {}) =>
    api
      .get<RespostaPaginada<ArtigoConhecimento>>("/conhecimento", {
        params: limpar(f),
      })
      .then((r) => r.data),
  buscarPorId: (id: number) =>
    api.get<ArtigoConhecimento>(`/conhecimento/${id}`).then((r) => r.data),
  criar: (p: ArtigoConhecimentoPayload) =>
    api.post<ArtigoConhecimento>("/conhecimento", p).then((r) => r.data),
  atualizar: (id: number, p: ArtigoConhecimentoPayload) =>
    api.put<ArtigoConhecimento>(`/conhecimento/${id}`, p).then((r) => r.data),
  excluir: (id: number) =>
    api.delete(`/conhecimento/${id}`).then(() => undefined),
};

// ===== Fornecedores =====
export const fornecedoresApi = {
  listar: (q?: string) =>
    api
      .get<Fornecedor[]>("/fornecedores", { params: limpar({ q }) })
      .then((r) => r.data),
  buscarPorId: (id: number) =>
    api.get<Fornecedor>(`/fornecedores/${id}`).then((r) => r.data),
  criar: (p: FornecedorPayload) =>
    api.post<Fornecedor>("/fornecedores", p).then((r) => r.data),
  atualizar: (id: number, p: FornecedorPayload) =>
    api.put<Fornecedor>(`/fornecedores/${id}`, p).then((r) => r.data),
  excluir: (id: number) =>
    api.delete(`/fornecedores/${id}`).then(() => undefined),
};

// ===== Contratos =====
export interface FiltroContratos {
  q?: string;
  status?: string;
  fornecedor_id?: number;
  vencendo?: number; // dias
  pagina?: number;
  tamanho?: number;
}

export const contratosApi = {
  listar: (f: FiltroContratos = {}) =>
    api
      .get<RespostaPaginada<Contrato>>("/contratos", { params: limpar(f) })
      .then((r) => r.data),
  buscarPorId: (id: number) =>
    api.get<Contrato>(`/contratos/${id}`).then((r) => r.data),
  criar: (p: ContratoPayload) =>
    api.post<Contrato>("/contratos", p).then((r) => r.data),
  atualizar: (id: number, p: ContratoPayload) =>
    api.put<Contrato>(`/contratos/${id}`, p).then((r) => r.data),
  excluir: (id: number) => api.delete(`/contratos/${id}`).then(() => undefined),
};

// ===== Reservas =====
export interface FiltroReservas {
  item_id?: number;
  status?: string;
  pagina?: number;
  tamanho?: number;
}

export const reservasApi = {
  listar: (f: FiltroReservas = {}) =>
    api
      .get<RespostaPaginada<Reserva>>("/reservas", { params: limpar(f) })
      .then((r) => r.data),
  equipamentos: () =>
    api
      .get<EquipamentoReservavel[]>("/reservas/equipamentos")
      .then((r) => r.data),
  buscarPorId: (id: number) =>
    api.get<Reserva>(`/reservas/${id}`).then((r) => r.data),
  criar: (p: ReservaPayload) =>
    api.post<Reserva>("/reservas", p).then((r) => r.data),
  atualizar: (id: number, p: ReservaPayload) =>
    api.put<Reserva>(`/reservas/${id}`, p).then((r) => r.data),
  definirStatus: (id: number, status: string) =>
    api
      .patch<Reserva>(`/reservas/${id}/status`, { status })
      .then((r) => r.data),
  excluir: (id: number) => api.delete(`/reservas/${id}`).then(() => undefined),
};

// ===== Usuários (admin) =====
export const usuariosApi = {
  listar: () => api.get<Usuario[]>("/usuarios").then((r) => r.data),
  criar: (p: UsuarioPayload) =>
    api.post<Usuario>("/usuarios", p).then((r) => r.data),
  redefinirSenha: (id: number, senha: string) =>
    api.patch<Usuario>(`/usuarios/${id}/senha`, { senha }).then((r) => r.data),
  definirAtivo: (id: number, ativo: boolean) =>
    api.patch<Usuario>(`/usuarios/${id}/ativo`, { ativo }).then((r) => r.data),
  definirPerfil: (id: number, perfil: Perfil) =>
    api.patch<Usuario>(`/usuarios/${id}/perfil`, { perfil }).then((r) => r.data),
};

// ===== Permissões por usuário (admin) =====
export const permissoesApi = {
  catalogo: () =>
    api.get<Permissao[]>("/permissoes/catalogo").then((r) => r.data),
  doUsuario: (id: number) =>
    api.get<EstadoPermissoes>(`/usuarios/${id}/permissoes`).then((r) => r.data),
  salvar: (id: number, chaves: string[]) =>
    api
      .put<EstadoPermissoes>(`/usuarios/${id}/permissoes`, { chaves })
      .then((r) => r.data),
};

// ===== Auditoria (admin) =====
export interface FiltroAuditoria {
  q?: string;
  usuario_id?: number;
  recurso?: string;
  acao?: string;
  resultado?: "sucesso" | "falha";
  de?: string;
  ate?: string;
  pagina?: number;
  tamanho?: number;
}

export const auditoriaApi = {
  listar: (f: FiltroAuditoria = {}) =>
    api
      .get<RespostaPaginada<RegistroAuditoria>>("/auditoria", {
        params: limpar(f),
      })
      .then((r) => r.data),
};

// ===== Relatórios =====
export type FormatoRelatorio = "json" | "csv" | "pdf";

export type RelatorioTipo =
  | "inventario"
  | "baixados"
  | "estoque-baixo"
  | "transferencias"
  | "emprestimos"
  | "entradas"
  | "movimentacoes";

// Catálogo: descreve cada tipo e quais filtros ele aceita (fonte do backend).
export interface DefinicaoRelatorio {
  tipo: RelatorioTipo;
  rotulo: string;
  descricao: string;
  eh_evento: boolean;
  usa_periodo: boolean;
  usa_setor: boolean;
  usa_responsavel: boolean;
  usa_categoria: boolean;
  usa_estado: boolean;
  permite_pdf: boolean;
}

export interface ResultadoRelatorio {
  tipo: RelatorioTipo;
  titulo: string;
  eh_evento: boolean;
  itens?: Item[];
  movimentacoes?: Movimentacao[];
}

export interface ParamsRelatorio {
  tipo: RelatorioTipo;
  secretaria_id?: number;
  setor_id?: number;
  responsavel_id?: number;
  categoria_id?: number;
  estado?: string;
  tipo_mov?: string;
  data_inicio?: string;
  data_fim?: string;
}

export const relatoriosApi = {
  // Catálogo de tipos (dirige o construtor no frontend).
  catalogo: () =>
    api.get<DefinicaoRelatorio[]>("/relatorios/catalogo").then((r) => r.data),

  // Endpoint único parametrizado do construtor.
  gerar: (p: ParamsRelatorio) =>
    api
      .get<ResultadoRelatorio>("/relatorios", { params: limpar(p) })
      .then((r) => r.data),

  // Atalho usado pelo Dashboard: inventário completo como lista de itens.
  inventario: () =>
    relatoriosApi.gerar({ tipo: "inventario" }).then((r) => r.itens ?? []),

  // Download de arquivo (CSV/PDF) como Blob.
  baixar: (
    tipo: RelatorioTipo,
    formato: "csv" | "pdf",
    params: Record<string, unknown> = {}
  ) =>
    api
      .get("/relatorios", {
        params: limpar({ ...params, tipo, formato }),
        responseType: "blob",
      })
      .then((r) => r.data as Blob),
};

// Remove chaves com valor undefined/null/"" antes de enviar como query.
export function limpar<T extends object>(obj: T): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined && v !== null && v !== "") out[k] = v;
  }
  return out as Partial<T>;
}

export { api };
