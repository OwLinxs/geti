// Tipos TypeScript espelhando os DTOs/JSON do backend Go (SIGE-TI).
// As tags `json` do backend ditam os nomes em snake_case usados aqui.

export type Perfil = "administrador" | "operador" | "solicitante";

export type EstadoConservacao = "novo" | "bom" | "regular" | "inservivel";

export type TipoMovimentacao =
  | "entrada_compra"
  | "entrada_doacao"
  | "entrada_devolucao"
  | "saida_emprestimo"
  | "saida_transferencia"
  | "saida_descarte";

// Campos de auditoria comuns (models.Base).
export interface Base {
  id: number;
  criado_em: string;
  atualizado_em: string;
}

export interface Usuario extends Base {
  nome: string;
  email: string;
  perfil: Perfil;
  ativo: boolean;
  // Permissões efetivas do usuário logado (presente só em /auth/eu).
  permissoes?: string[];
}

// Permissão delegável do catálogo (gestão de permissões por usuário).
export interface Permissao {
  chave: string;
  rotulo: string;
  grupo: string;
  descricao: string;
}

// Estado das permissões de um usuário específico.
export interface EstadoPermissoes {
  usuario_id: number;
  perfil: Perfil;
  todas_fixas: boolean; // administrador: tem tudo, não editável
  editavel: boolean; // só operador pode ter permissões ajustadas
  concedidas: string[];
}

export interface Categoria extends Base {
  nome: string;
  descricao: string;
  consumivel: boolean;
}

export type TipoCampo = "texto" | "numero" | "lista" | "data" | "booleano";

// Definição de um campo customizado (atributo) de uma categoria.
export interface CampoCategoria extends Base {
  categoria_id: number;
  nome: string;
  chave: string;
  tipo: TipoCampo;
  opcoes?: string; // opções do tipo "lista", uma por linha
  obrigatorio: boolean;
  ordem: number;
}

export interface CampoCategoriaPayload {
  nome: string;
  tipo: TipoCampo;
  opcoes?: string;
  obrigatorio: boolean;
  ordem: number;
}

// Valor de um campo customizado num item.
export interface ItemAtributo extends Base {
  item_id: number;
  campo_id: number;
  campo?: CampoCategoria | null;
  valor: string;
}

// Enviado no cadastro/edição de item.
export interface AtributoPayload {
  campo_id: number;
  valor: string;
}

export interface Setor extends Base {
  nome: string;
  sigla: string;
  localizacao: string;
  // Hierarquia: unidade superior (null = topo/Secretaria).
  pai_id?: number | null;
  pai?: Setor | null;
}

// Unidade/local externo de origem do chamado (UPA, posto de saúde, escola,
// bairro/região), usada quando não há servidor nominalmente identificado.
export interface Unidade extends Base {
  nome: string;
  sigla?: string;
  endereco?: string;
  telefone?: string;
  observacao?: string;
  ativo: boolean;
}

export interface Servidor extends Base {
  nome: string;
  matricula: string;
  setor_id?: number | null;
  setor?: Setor | null;
  ativo: boolean;
  // Acesso ao portal do solicitante (sob controle do admin).
  email?: string | null;
  acesso_portal?: boolean;
  senha_definida_em?: string | null;
}

// Sessão do servidor no portal do solicitante.
export interface ResultadoLoginServidor {
  token: string;
  expira_em: string;
  servidor: Servidor;
}

export interface Item extends Base {
  descricao: string;
  categoria_id: number;
  categoria?: Categoria | null;
  numero_patrimonio?: string | null;
  numero_serie?: string | null;
  lote_codigo?: string;
  marca: string;
  modelo: string;
  estado_conservacao: EstadoConservacao;
  quantidade: number;
  estoque_minimo: number;
  setor_id?: number | null;
  setor?: Setor | null;
  responsavel_id?: number | null;
  responsavel?: Servidor | null;
  data_aquisicao?: string | null;
  valor?: number | null;
  garantia_ate?: string | null;
  numero_empenho?: string;
  processo_administrativo?: string;
  cadastrado_por_id?: number | null;
  cadastrado_por?: Usuario | null;
  baixado: boolean;
  data_baixa?: string | null;
  motivo_baixa?: string;
  reservavel?: boolean;
  atributos?: ItemAtributo[] | null;
}

export interface ItemFoto extends Base {
  item_id: number;
  nome: string;
  tipo: string;
  tamanho: number;
  legenda?: string;
  cadastrado_por_id?: number | null;
  cadastrado_por?: Usuario | null;
  // URL assinada (HMAC) para exibir/baixar a foto. Relativa à origem da API.
  url: string;
}

export interface Movimentacao extends Base {
  item_id: number;
  item?: Item | null;
  tipo: TipoMovimentacao;
  quantidade: number;
  saldo_resultante: number;
  setor_origem_id?: number | null;
  setor_origem?: Setor | null;
  setor_destino_id?: number | null;
  setor_destino?: Setor | null;
  servidor_id?: number | null;
  servidor?: Servidor | null;
  registrado_por_id: number;
  registrado_por?: Usuario | null;
  origem_descricao?: string;
  destino_descricao?: string;
  observacao?: string;
  data_evento: string;
}

// Evento unificado da linha do tempo de um item (movimentação, OS ou termo).
export interface EventoTimeline {
  tipo: "cadastro" | "movimentacao" | "os" | "termo";
  data: string;
  titulo: string;
  detalhe?: string;
  ref_id: number;
}

export interface TermoResponsabilidade extends Base {
  numero: string;
  item_id: number;
  item?: Item | null;
  servidor_id: number;
  servidor?: Servidor | null;
  movimentacao_id?: number | null;
  emitido_por_id: number;
  emitido_por?: Usuario | null;
  item_descricao_snapshot: string;
  patrimonio_snapshot?: string;
  servidor_nome_snapshot: string;
  servidor_matricula_snapshot: string;
  observacao?: string;
  data_emissao: string;
}

// ===== Manutenção / Ordem de Serviço =====

export type StatusOS =
  | "aberta"
  | "em_andamento"
  | "aguardando_peca"
  | "concluida"
  | "cancelada";

export type PrioridadeOS = "baixa" | "normal" | "alta";

export interface OrdemServicoPasso extends Base {
  ordem_servico_id: number;
  ordem: number;
  descricao: string;
  concluido: boolean;
  observacao?: string;
}

export interface CategoriaChamado extends Base {
  nome: string;
  descricao?: string;
  ordem: number;
  ativo: boolean;
  checklist_padrao?: string[];
}

export interface CategoriaChamadoPayload {
  nome: string;
  descricao?: string;
  ordem?: number;
  ativo?: boolean;
  checklist_padrao?: string[];
}

// Campo customizado preenchido ao ABRIR um chamado de uma categoria.
export interface CampoCategoriaChamado extends Base {
  categoria_chamado_id: number;
  nome: string;
  chave: string;
  tipo: TipoCampo;
  opcoes?: string;
  obrigatorio: boolean;
  ordem: number;
}

// Valor de um campo customizado numa OS.
export interface OrdemServicoAtributo extends Base {
  ordem_servico_id: number;
  campo_id: number;
  campo?: CampoCategoriaChamado | null;
  valor: string;
}

export interface OrdemServico extends Base {
  numero: string;
  origem?: string;
  referencia_externa?: string;
  grupo_atendimento?: string;
  assunto?: string;
  categoria_chamado_id?: number | null;
  categoria_chamado?: CategoriaChamado | null;
  atributos?: OrdemServicoAtributo[] | null;
  solicitante_contato?: string;
  item_id?: number;
  item?: Item | null;
  equipamento_descricao?: string;
  equipamento_identificacao?: string;
  equipamento_snapshot: string;
  patrimonio_snapshot?: string;
  setor_id?: number | null;
  setor?: Setor | null;
  solicitante_id?: number | null;
  solicitante?: Servidor | null;
  solicitante_nome_snapshot?: string;
  unidade_id?: number | null;
  unidade?: Unidade | null;
  unidade_nome_snapshot?: string;
  defeito_relatado: string;
  diagnostico?: string;
  solucao_aplicada?: string;
  prioridade: PrioridadeOS;
  status: StatusOS;
  tecnico_id?: number | null;
  tecnico?: Usuario | null;
  aberto_por_id: number;
  aberto_por?: Usuario | null;
  data_abertura: string;
  data_conclusao?: string | null;
  prazo_resposta_em?: string | null;
  prazo_resolucao_em?: string | null;
  primeira_resposta_em?: string | null;
  avaliacao_nota?: number | null;
  avaliacao_comentario?: string;
  avaliado_em?: string | null;
  ultima_msg_solicitante_em?: string | null;
  passos?: OrdemServicoPasso[];
}

// ===== Conversa do chamado (mensagens) =====

export type DirecaoMensagem = "saida" | "entrada" | "interna";
export type AutorTipoMensagem = "tecnico" | "servidor" | "sistema";

export interface MensagemChamado extends Base {
  ordem_servico_id: number;
  direcao: DirecaoMensagem;
  autor_tipo: AutorTipoMensagem;
  autor_id?: number | null;
  autor?: Usuario | null;
  autor_nome: string;
  texto: string;
  interna: boolean;
  status: string;
  anexo_nome?: string;
  anexo_tipo?: string;
  anexo_tamanho?: number;
  enviada_em: string;
}

// ===== Dashboard / timeline de chamados =====

export interface ContagemRotulo {
  rotulo: string;
  total: number;
}

export interface DashboardChamados {
  abertos_total: number;
  por_status: ContagemRotulo[];
  por_prioridade: ContagemRotulo[];
  por_categoria: ContagemRotulo[];
  sem_tecnico: number;
  resposta_atrasada: number;
  resolucao_atrasada: number;
  concluidos_ultimos_30: number;
  tempo_medio_resolucao_horas: number;
  nota_media: number;
  total_avaliacoes: number;
}

export interface EventoChamado {
  id: number;
  ordem_servico_id: number;
  tipo: string;
  descricao: string;
  autor_nome?: string;
  criado_em: string;
}

// ===== Notificações / configuração =====

export interface Notificacao extends Base {
  usuario_id: number;
  titulo: string;
  mensagem?: string;
  tipo: string;
  recurso_id?: number | null;
  lida: boolean;
}

export interface RespostaRapida extends Base {
  titulo: string;
  conteudo: string;
  ordem: number;
  ativo: boolean;
}

export interface RespostaRapidaPayload {
  titulo: string;
  conteudo: string;
  ordem?: number;
  ativo?: boolean;
}

export interface ConfigChamados {
  notificar_equipe_novo_chamado: boolean;
  notificar_solicitante_resposta: boolean;
  notificar_solicitante_status: boolean;
  email_ativo: boolean;
  smtp_host: string;
  smtp_porta: number;
  smtp_usuario: string;
  smtp_senha: string;
  smtp_remetente: string;
  sla_resposta_alta_h: number;
  sla_resposta_normal_h: number;
  sla_resposta_baixa_h: number;
  sla_resolucao_alta_h: number;
  sla_resolucao_normal_h: number;
  sla_resolucao_baixa_h: number;
  auto_cadastro_ativo: boolean;
  dominios_permitidos: string;
}

// ===== Base de conhecimento =====

export interface ArtigoConhecimento extends Base {
  titulo: string;
  categoria?: string;
  conteudo: string;
  autor_id?: number | null;
  autor?: Usuario | null;
  publicado: boolean;
  visualizacoes: number;
}

// ===== Fornecedores e contratos =====

export interface Fornecedor extends Base {
  nome: string;
  cnpj?: string;
  email?: string;
  telefone?: string;
  endereco?: string;
  observacao?: string;
}

export type StatusContrato = "vigente" | "encerrado" | "cancelado";

export interface Contrato extends Base {
  numero: string;
  fornecedor_id: number;
  fornecedor?: Fornecedor | null;
  objeto: string;
  data_inicio?: string | null;
  data_fim?: string | null;
  valor?: number | null;
  status: StatusContrato;
  observacao?: string;
}

// ===== Reservas de equipamento =====

export type StatusReserva = "reservada" | "em_uso" | "devolvida" | "cancelada";

// Item do pool de reservas + reserva ativa (null = no departamento).
export interface EquipamentoReservavel {
  item: Item;
  reserva_ativa: Reserva | null;
}

export interface Reserva extends Base {
  item_id: number;
  item?: Item | null;
  solicitante_id?: number | null;
  solicitante?: Servidor | null;
  data_inicio: string;
  data_fim: string;
  finalidade?: string;
  local_destino?: string;
  status: StatusReserva;
  aprovado_por_id?: number | null;
  aprovado_por?: Usuario | null;
  observacao?: string;
}

// ===== Respostas =====

export interface ResultadoLogin {
  token: string;
  expira_em: string;
  usuario: Usuario;
}

// Resposta paginada (itens e movimentações).
export interface RespostaPaginada<T> {
  dados: T[];
  total: number;
  pagina: number;
  tamanho: number;
}

// Registro da trilha de auditoria (admin).
export interface RegistroAuditoria {
  id: number;
  criado_em: string;
  usuario_id?: number | null;
  usuario_nome: string;
  usuario_email?: string;
  acao: string;
  recurso?: string;
  recurso_id?: number | null;
  metodo?: string;
  caminho?: string;
  status: number;
  ip?: string;
  detalhe?: string;
}

// Erro de uma linha na importação em massa de itens.
export interface ErroLinhaImportacao {
  linha: number;
  descricao: string;
  mensagem: string;
}

// Resultado da importação (ou simulação) de itens via CSV.
export interface ResultadoImportacao {
  validacao: boolean;
  total: number;
  importados: number;
  validas: number;
  erros: ErroLinhaImportacao[];
}

// Resposta do registro de movimentação.
export interface ResultadoMovimentacao {
  movimentacao: Movimentacao;
  item: Item;
  alerta_estoque: boolean;
}

// Erro de validação por campo (HTTP 422).
export interface ErroValidacao {
  erro: string;
  campos?: Record<string, string>;
}

// ===== Payloads de entrada =====

export interface ItemPayload {
  descricao: string;
  categoria_id: number;
  numero_patrimonio?: string | null;
  numero_serie?: string | null;
  marca: string;
  modelo: string;
  estado_conservacao: EstadoConservacao;
  quantidade: number;
  estoque_minimo: number;
  setor_id?: number | null;
  responsavel_id?: number | null;
  data_aquisicao?: string | null;
  valor?: number | null;
  garantia_ate?: string | null;
  numero_empenho?: string | null;
  processo_administrativo?: string | null;
  reservavel?: boolean;
  atributos?: AtributoPayload[];
}

export interface MovimentacaoPayload {
  item_id: number;
  tipo: TipoMovimentacao;
  quantidade: number;
  setor_origem_id?: number | null;
  setor_destino_id?: number | null;
  servidor_id?: number | null;
  observacao?: string;
  motivo_baixa?: string;
  data_evento?: string | null;
}

export interface CategoriaPayload {
  nome: string;
  descricao: string;
  consumivel: boolean;
}

export interface SetorPayload {
  nome: string;
  sigla: string;
  localizacao: string;
  pai_id?: number | null;
}

export interface ServidorPayload {
  nome: string;
  matricula: string;
  setor_id?: number | null;
  ativo?: boolean;
  email?: string | null;
  acesso_portal?: boolean;
}

export interface UsuarioPayload {
  nome: string;
  email: string;
  senha: string;
  perfil: Perfil;
  ativo?: boolean;
}

export interface TermoPayload {
  item_id: number;
  servidor_id: number;
  movimentacao_id?: number | null;
  observacao?: string;
}

export interface OrdemServicoPayload {
  item_id?: number;
  equipamento_descricao?: string;
  equipamento_identificacao?: string;
  setor_id?: number | null;
  categoria_chamado_id?: number | null;
  solicitante_id?: number | null;
  unidade_id?: number | null;
  solicitante_nome?: string;
  solicitante_contato?: string;
  defeito_relatado: string;
  diagnostico?: string;
  solucao_aplicada?: string;
  prioridade: PrioridadeOS;
  tecnico_id?: number | null;
  atributos?: { campo_id: number; valor: string }[];
}

export interface UnidadePayload {
  nome: string;
  sigla?: string;
  endereco?: string;
  telefone?: string;
  observacao?: string;
  ativo?: boolean;
}

export interface PassoPayload {
  descricao: string;
  concluido: boolean;
  observacao?: string;
}

export interface ArtigoConhecimentoPayload {
  titulo: string;
  categoria?: string;
  conteudo: string;
  publicado?: boolean;
}

export interface FornecedorPayload {
  nome: string;
  cnpj?: string;
  email?: string;
  telefone?: string;
  endereco?: string;
  observacao?: string;
}

export interface ContratoPayload {
  numero: string;
  fornecedor_id: number;
  objeto: string;
  data_inicio?: string | null;
  data_fim?: string | null;
  valor?: number | null;
  status?: StatusContrato;
  observacao?: string;
}

export interface ReservaPayload {
  item_id: number;
  solicitante_id?: number | null;
  data_inicio?: string | null;
  data_fim?: string | null;
  finalidade?: string;
  local_destino?: string;
  status?: StatusReserva;
  observacao?: string;
}
