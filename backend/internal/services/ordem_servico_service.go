package services

import (
	"fmt"
	"log"
	"strings"
	"time"

	"github.com/pmfb/sige-ti/internal/config"
	"github.com/pmfb/sige-ti/internal/models"
	"github.com/pmfb/sige-ti/internal/repositories"
	"gorm.io/gorm"
)

// OrdemServicoService orquestra o módulo de manutenção (ordens de serviço).
type OrdemServicoService struct {
	repo        repositories.OrdemServicoRepository
	itemRepo    repositories.ItemRepository
	setorRepo   repositories.SetorRepository
	servRepo    repositories.ServidorRepository
	usuarioRepo repositories.UsuarioRepository
	catRepo     repositories.CategoriaChamadoRepository
	campoRepo   repositories.CampoCategoriaChamadoRepository
	unidadeRepo repositories.UnidadeRepository
	eventoRepo  repositories.EventoChamadoRepository
	notif       *NotificacaoService
	configSvc   *ConfiguracaoService
	cfg         *config.Config
	mensageiro  *MensagemService
}

// SetMensageiro liga o serviço de mensagens (para avisar o contato no WhatsApp
// quando o chamado é encerrado).
func (s *OrdemServicoService) SetMensageiro(m *MensagemService) { s.mensageiro = m }

// SetEventos liga o repositório de eventos (linha do tempo do chamado).
func (s *OrdemServicoService) SetEventos(r repositories.EventoChamadoRepository) {
	s.eventoRepo = r
}

// registrarEvento grava um evento na linha do tempo (best-effort).
func (s *OrdemServicoService) registrarEvento(osID uint, tipo, desc, autor string) {
	if s.eventoRepo == nil {
		return
	}
	_ = s.eventoRepo.Criar(&models.EventoChamado{
		OrdemServicoID: osID,
		Tipo:           tipo,
		Descricao:      desc,
		AutorNome:      autor,
	})
}

// Dashboard devolve os indicadores agregados dos chamados.
func (s *OrdemServicoService) Dashboard() (repositories.DashboardChamados, error) {
	return s.repo.Dashboard()
}

// ListarEventos devolve a linha do tempo de um chamado.
func (s *OrdemServicoService) ListarEventos(osID uint) ([]models.EventoChamado, error) {
	if s.eventoRepo == nil {
		return nil, nil
	}
	return s.eventoRepo.ListarPorOS(osID)
}

// VerificarSLA varre chamados que furaram o prazo (resposta e resolução), avisa
// a equipe e marca como notificado (evita repetição). Executado por um job.
func (s *OrdemServicoService) VerificarSLA() {
	if s.notif == nil {
		return
	}
	agora := time.Now().UTC()
	for _, tipo := range []string{"resposta", "resolucao"} {
		lista, err := s.repo.SLAEstourado(tipo, agora)
		if err != nil {
			log.Printf("[sla] falha ao buscar estourados (%s): %v", tipo, err)
			continue
		}
		for i := range lista {
			os := &lista[i]
			s.notif.NotificarSLAEstourado(os, tipo)
			s.registrarEvento(os.ID, "sla",
				fmt.Sprintf("SLA de %s estourado", tipo), "")
			if err := s.repo.MarcarSLANotificado(os.ID, tipo); err != nil {
				log.Printf("[sla] falha ao marcar notificado: %v", err)
			}
		}
	}
}

// SetNotificador liga o serviço de notificações (injeção pós-construção para
// evitar acoplamento no construtor).
func (s *OrdemServicoService) SetNotificador(n *NotificacaoService) { s.notif = n }

// SetConfig liga o serviço de configuração (para calcular prazos de SLA).
func (s *OrdemServicoService) SetConfig(c *ConfiguracaoService) { s.configSvc = c }

func NewOrdemServicoService(
	repo repositories.OrdemServicoRepository,
	itemRepo repositories.ItemRepository,
	setorRepo repositories.SetorRepository,
	servRepo repositories.ServidorRepository,
	usuarioRepo repositories.UsuarioRepository,
	catRepo repositories.CategoriaChamadoRepository,
	campoRepo repositories.CampoCategoriaChamadoRepository,
	unidadeRepo repositories.UnidadeRepository,
	cfg *config.Config,
) *OrdemServicoService {
	return &OrdemServicoService{
		repo:        repo,
		itemRepo:    itemRepo,
		setorRepo:   setorRepo,
		servRepo:    servRepo,
		usuarioRepo: usuarioRepo,
		catRepo:     catRepo,
		campoRepo:   campoRepo,
		unidadeRepo: unidadeRepo,
		cfg:         cfg,
	}
}

// EntradaOS reúne os dados de abertura/edição de uma ordem de serviço.
type EntradaOS struct {
	ItemID                   uint // 0 = máquina externa
	Assunto                  string
	EquipamentoDescricao     string
	EquipamentoIdentificacao string
	SetorID                  *uint
	CategoriaChamadoID       *uint
	SolicitanteID            *uint
	UnidadeID                *uint // local/unidade externa de origem (opcional)
	DefeitoRelatado          string
	Diagnostico              string
	SolucaoAplicada          string
	Prioridade               string
	TecnicoID                *uint
	AbertoPorID              uint // usado apenas na criação (0 = sem autor, ex.: integração)

	// Atributos customizados (campos da categoria) preenchidos na abertura.
	Atributos []AtributoChamado

	// ExigirCompletos liga a validação de abertura manual completa (categoria,
	// técnico, departamento e solicitante obrigatórios). Fica FALSE na
	// integração (WhatsApp) e no desdobramento, que abrem chamados mínimos.
	ExigirCompletos bool

	// Campos usados por chamados externos (integração):
	SolicitanteNome    string // nome do solicitante quando não é servidor cadastrado
	SolicitanteContato string // telefone/WhatsApp do solicitante externo
	Origem             string // "interno" (padrão) ou "whatsapp"/externo
	ReferenciaExterna  string // id do card na plataforma externa (idempotência)
	GrupoAtendimento   string // agrupa OS de um mesmo chamado (desdobramento)
}

// AtributoChamado é um valor de campo customizado informado na abertura.
type AtributoChamado struct {
	CampoID uint
	Valor   string
}

// resolverAtributos valida (obrigatórios) e monta os atributos customizados a
// gravar, conforme os campos da categoria. Só exige obrigatórios em aberturas
// por formulário (interno/portal) — a integração abre chamado mínimo.
func (s *OrdemServicoService) resolverAtributos(
	categoriaID *uint, origem string, entradas []AtributoChamado,
) ([]models.OrdemServicoAtributo, *ErroValidacao) {
	if s.campoRepo == nil || categoriaID == nil {
		return nil, nil
	}
	campos, err := s.campoRepo.ListarPorCategoria(*categoriaID)
	if err != nil || len(campos) == 0 {
		return nil, nil
	}
	valores := map[uint]string{}
	for _, a := range entradas {
		valores[a.CampoID] = strings.TrimSpace(a.Valor)
	}
	formBased := origem == "" || origem == "interno" || origem == "portal"
	ev := NovoErroValidacao()
	var out []models.OrdemServicoAtributo
	for _, c := range campos {
		v := valores[c.ID]
		if c.Obrigatorio && formBased && v == "" {
			ev.Add(fmt.Sprintf("campo_%d", c.ID), "Preencha o campo \""+c.Nome+"\".")
		}
		if v != "" {
			out = append(out, models.OrdemServicoAtributo{CampoID: c.ID, Valor: v})
		}
	}
	if ev.TemErros() {
		return nil, ev
	}
	return out, nil
}

// dadosValidados guarda as entidades resolvidas durante a validação.
type dadosValidados struct {
	item            *models.Item
	solicitanteNome string
	unidadeNome     string
	prioridade      models.PrioridadeOS
}

func (s *OrdemServicoService) validar(in EntradaOS) (*dadosValidados, error) {
	ev := NovoErroValidacao()
	d := &dadosValidados{}

	if strings.TrimSpace(in.DefeitoRelatado) == "" {
		ev.Add("defeito_relatado", "Descreva o defeito relatado.")
	}

	// Abertura rápida pela equipe: exige apenas categoria e solicitante (além da
	// descrição). Técnico e departamento ficam para a classificação posterior.
	// Não se aplica à integração/desdobramento/portal.
	if in.ExigirCompletos {
		if in.CategoriaChamadoID == nil {
			ev.Add("categoria_chamado_id", "Selecione a categoria do chamado.")
		}
		// Origem obrigatória, mas flexível: servidor cadastrado, unidade/local
		// externo (UPA, posto...) OU nome livre do solicitante. Cobre o caso de
		// chamados de locais sem servidor nominalmente identificado.
		if in.SolicitanteID == nil && in.UnidadeID == nil &&
			strings.TrimSpace(in.SolicitanteNome) == "" {
			ev.Add("solicitante_id", "Identifique a origem: selecione o solicitante, uma unidade ou informe o nome.")
		}
	}

	// Equipamento é OPCIONAL: pode ser item do inventário, descrição de máquina
	// externa, ou nada (chamado de helpdesk identificado pelo Assunto). Exige-se
	// apenas que haja Assunto OU equipamento OU defeito para descrever o chamado.
	if in.ItemID != 0 {
		item, err := s.itemRepo.BuscarPorID(in.ItemID)
		if err != nil {
			ev.Add("item_id", "Item do inventário não encontrado.")
		} else {
			d.item = item
		}
	}
	if in.ItemID == 0 &&
		strings.TrimSpace(in.EquipamentoDescricao) == "" &&
		strings.TrimSpace(in.Assunto) == "" &&
		strings.TrimSpace(in.DefeitoRelatado) == "" {
		ev.Add("assunto", "Informe ao menos o assunto ou a descrição do chamado.")
	}

	if in.SetorID != nil {
		if _, err := s.setorRepo.BuscarPorID(*in.SetorID); err != nil {
			ev.Add("setor_id", "Departamento não encontrado.")
		}
	}
	if in.CategoriaChamadoID != nil && s.catRepo != nil {
		if _, err := s.catRepo.BuscarPorID(*in.CategoriaChamadoID); err != nil {
			ev.Add("categoria_chamado_id", "Categoria de chamado não encontrada.")
		}
	}
	if in.SolicitanteID != nil {
		serv, err := s.servRepo.BuscarPorID(*in.SolicitanteID)
		if err != nil {
			ev.Add("solicitante_id", "Servidor solicitante não encontrado.")
		} else {
			d.solicitanteNome = serv.Nome
		}
	}
	if in.UnidadeID != nil && s.unidadeRepo != nil {
		u, err := s.unidadeRepo.BuscarPorID(*in.UnidadeID)
		if err != nil {
			ev.Add("unidade_id", "Unidade de origem não encontrada.")
		} else {
			d.unidadeNome = u.Nome
		}
	}
	if in.TecnicoID != nil {
		if _, err := s.usuarioRepo.BuscarPorID(*in.TecnicoID); err != nil {
			ev.Add("tecnico_id", "Técnico responsável não encontrado.")
		}
	}

	prio := models.PrioridadeOS(strings.TrimSpace(in.Prioridade))
	if prio == "" {
		prio = models.PrioridadeNormal
	}
	if !models.PrioridadeOSValida(prio) {
		ev.Add("prioridade", "Prioridade inválida.")
	}
	d.prioridade = prio

	if ev.TemErros() {
		return nil, ev
	}
	return d, nil
}

// aplicarEquipamento preenche os campos de equipamento (e snapshots) na OS.
func aplicarEquipamento(os *models.OrdemServico, in EntradaOS, item *models.Item) {
	if in.ItemID != 0 {
		id := in.ItemID
		os.ItemID = &id
	} else {
		os.ItemID = nil
	}
	os.Assunto = strings.TrimSpace(in.Assunto)
	os.EquipamentoIdentificacao = strings.TrimSpace(in.EquipamentoIdentificacao)
	if item != nil {
		os.EquipamentoDescricao = ""
		os.EquipamentoSnapshot = item.Descricao
		os.PatrimonioSnapshot = derefStr(item.NumeroPatrimonio)
	} else {
		desc := strings.TrimSpace(in.EquipamentoDescricao)
		os.EquipamentoDescricao = desc
		// Título do card: descrição do equipamento, senão o assunto do chamado.
		if desc != "" {
			os.EquipamentoSnapshot = desc
		} else {
			os.EquipamentoSnapshot = strings.TrimSpace(in.Assunto)
		}
		os.PatrimonioSnapshot = ""
	}
}

// Criar abre uma nova OS, semeia os passos padrão e gera a numeração
// sequencial em transação (evita números duplicados).
func (s *OrdemServicoService) Criar(in EntradaOS) (*models.OrdemServico, error) {
	if in.AbertoPorID == 0 {
		return nil, ErrNaoAutorizado
	}
	d, err := s.validar(in)
	if err != nil {
		return nil, err
	}

	origemAtrib := strings.TrimSpace(in.Origem)
	if origemAtrib == "" {
		origemAtrib = "interno"
	}
	atribs, evAtrib := s.resolverAtributos(in.CategoriaChamadoID, origemAtrib, in.Atributos)
	if evAtrib != nil {
		return nil, evAtrib
	}

	// Nome do solicitante: do servidor cadastrado ou, para chamado externo, o
	// nome informado no payload.
	nomeSolic := d.solicitanteNome
	if nomeSolic == "" {
		nomeSolic = strings.TrimSpace(in.SolicitanteNome)
	}
	origem := strings.TrimSpace(in.Origem)
	if origem == "" {
		origem = "interno"
	}

	os := &models.OrdemServico{
		Origem:                  origem,
		ReferenciaExterna:       strings.TrimSpace(in.ReferenciaExterna),
		GrupoAtendimento:        strings.TrimSpace(in.GrupoAtendimento),
		SetorID:                 in.SetorID,
		CategoriaChamadoID:      in.CategoriaChamadoID,
		SolicitanteID:           in.SolicitanteID,
		SolicitanteNomeSnapshot: nomeSolic,
		SolicitanteContato:      strings.TrimSpace(in.SolicitanteContato),
		UnidadeID:               in.UnidadeID,
		UnidadeNomeSnapshot:     d.unidadeNome,
		DefeitoRelatado:         strings.TrimSpace(in.DefeitoRelatado),
		Diagnostico:             strings.TrimSpace(in.Diagnostico),
		SolucaoAplicada:         strings.TrimSpace(in.SolucaoAplicada),
		Prioridade:              d.prioridade,
		Status:                  models.OSAberta,
		TecnicoID:               in.TecnicoID,
		AbertoPorID:             in.AbertoPorID,
		DataAbertura:            time.Now().UTC(),
		Passos:                  passosPadrao(),
	}
	// Se a categoria tem checklist modelo, usa-o em vez do padrão genérico.
	if in.CategoriaChamadoID != nil {
		if tp := s.passosDaCategoria(*in.CategoriaChamadoID); len(tp) > 0 {
			os.Passos = tp
		}
	}
	aplicarEquipamento(os, in, d.item)
	s.aplicarPrazosSLA(os)
	// Chamado externo (WhatsApp): a pessoa acabou de escrever → janela 24h aberta.
	if os.Origem != "interno" {
		agora := time.Now().UTC()
		os.UltimaMsgSolicitanteEm = &agora
	}

	err = s.repo.DB().Transaction(func(tx *gorm.DB) error {
		numero, err := s.repo.ProximoNumero(tx, time.Now().UTC().Year())
		if err != nil {
			return err
		}
		os.Numero = numero
		return s.repo.CriarComTx(tx, os)
	})
	if err != nil {
		return nil, err
	}
	// Grava os atributos customizados (campos da categoria) após a OS existir.
	if s.campoRepo != nil && atribs != nil {
		if err := s.campoRepo.SubstituirAtributosDaOS(os.ID, atribs); err != nil {
			return nil, err
		}
	}
	criada, err := s.repo.BuscarPorID(os.ID)
	if err != nil {
		return nil, err
	}
	if s.notif != nil {
		s.notif.NotificarNovoChamado(criada)
	}
	s.registrarEvento(criada.ID, "aberto", "Chamado aberto", criada.SolicitanteNomeSnapshot)
	return criada, nil
}

// Desdobrar cria uma OS irmã, no mesmo atendimento, para um segundo equipamento
// do mesmo chamado (ex.: o solicitante trouxe 2 computadores). A OS de origem
// mantém o vínculo externo (card/WhatsApp) e o canal de conversa; a irmã nasce
// INTERNA, sem ReferenciaExterna e sem contato do solicitante, para não duplicar
// o sync do ZapGov nem desviar as respostas do solicitante para a OS errada.
func (s *OrdemServicoService) Desdobrar(id uint, in EntradaOS, abertoPorID uint) (*models.OrdemServico, error) {
	if abertoPorID == 0 {
		return nil, ErrNaoAutorizado
	}
	origem, err := s.repo.BuscarPorID(id)
	if err != nil {
		return nil, traduzErroRepo(err)
	}

	// Garante o código do atendimento; se a origem ainda não tem grupo, cria um
	// a partir do seu número e grava, para ambas ficarem agrupadas.
	grupo := origem.GrupoAtendimento
	if grupo == "" {
		grupo = "AT-" + origem.Numero
		origem.GrupoAtendimento = grupo
		if err := s.repo.Atualizar(origem); err != nil {
			return nil, err
		}
	}

	defeito := strings.TrimSpace(in.DefeitoRelatado)
	if defeito == "" {
		defeito = origem.DefeitoRelatado
	}

	nova := EntradaOS{
		ItemID:                   in.ItemID,
		EquipamentoDescricao:     in.EquipamentoDescricao,
		EquipamentoIdentificacao: in.EquipamentoIdentificacao,
		Assunto:                  origem.Assunto,
		SetorID:                  origem.SetorID,
		CategoriaChamadoID:       origem.CategoriaChamadoID,
		SolicitanteID:            origem.SolicitanteID,
		SolicitanteNome:          origem.SolicitanteNomeSnapshot,
		DefeitoRelatado:          defeito,
		Prioridade:               string(origem.Prioridade),
		TecnicoID:                origem.TecnicoID,
		AbertoPorID:              abertoPorID,
		Origem:                   "interno",
		GrupoAtendimento:         grupo,
	}
	return s.Criar(nova)
}

// AbrirViaPortalServidor abre um chamado em nome do próprio servidor logado no
// portal. O autor (AbertoPorID, FK obrigatória para Usuario) recai sobre o
// administrador do sistema; o solicitante é o servidor. Não exige os campos
// completos (categoria/técnico/depto ficam para a equipe classificar).
func (s *OrdemServicoService) AbrirViaPortalServidor(in EntradaOS, servidorID uint) (*models.OrdemServico, error) {
	srv, err := s.servRepo.BuscarPorID(servidorID)
	if err != nil {
		return nil, traduzErroRepo(err)
	}
	id := servidorID
	in.SolicitanteID = &id
	in.SolicitanteNome = srv.Nome
	if srv.SetorID != nil && in.SetorID == nil {
		in.SetorID = srv.SetorID // departamento de origem = lotação do servidor
	}
	in.Origem = "portal"
	in.ExigirCompletos = false
	if in.AbertoPorID == 0 {
		if admin, err := s.usuarioRepo.PrimeiroAdministrador(); err == nil {
			in.AbertoPorID = admin.ID
		}
	}
	return s.Criar(in)
}

// ListarDoGrupo devolve as OUTRAS OS do mesmo atendimento (exceto a informada).
func (s *OrdemServicoService) ListarDoGrupo(id uint) ([]models.OrdemServico, error) {
	os, err := s.repo.BuscarPorID(id)
	if err != nil {
		return nil, traduzErroRepo(err)
	}
	if os.GrupoAtendimento == "" {
		return []models.OrdemServico{}, nil
	}
	return s.repo.ListarPorGrupo(os.GrupoAtendimento, id)
}

// UpsertViaIntegracao cria ou atualiza uma OS a partir de um chamado externo.
// Idempotência: se ReferenciaExterna já existe, atualiza; senão, cria. Devolve
// também se foi criada (para o handler responder 201 vs 200).
func (s *OrdemServicoService) UpsertViaIntegracao(in EntradaOS) (*models.OrdemServico, bool, error) {
	in = s.prepararIntegracao(in)
	// Reusa o chamado ABERTO da mesma referência (conversa); se não houver
	// aberto, abre um novo — permitindo histórico de vários chamados por pessoa.
	if ref := strings.TrimSpace(in.ReferenciaExterna); ref != "" {
		aberta, err := s.repo.BuscarAbertaPorReferencia(ref)
		if err == nil && aberta != nil {
			atualizada, err := s.Atualizar(aberta.ID, in)
			if err != nil {
				return nil, false, err
			}
			return atualizada, false, nil
		}
	}
	criada, err := s.Criar(in)
	if err != nil {
		return nil, false, err
	}
	return criada, true, nil
}

// AbrirNovoViaIntegracao cria SEMPRE um chamado novo (não reaproveita aberto),
// usado quando a mensagem chega e não há chamado aberto na conversa.
func (s *OrdemServicoService) AbrirNovoViaIntegracao(in EntradaOS) (*models.OrdemServico, error) {
	return s.Criar(s.prepararIntegracao(in))
}

// BuscarAbertaPorReferencia devolve o chamado ativo mais recente da referência.
func (s *OrdemServicoService) BuscarAbertaPorReferencia(ref string) (*models.OrdemServico, error) {
	return s.repo.BuscarAbertaPorReferencia(ref)
}

// prepararIntegracao aplica defaults comuns a chamados vindos da integração
// (origem e autor administrador quando não há usuário).
func (s *OrdemServicoService) prepararIntegracao(in EntradaOS) EntradaOS {
	if in.Origem == "" {
		in.Origem = "externo"
	}
	if in.AbertoPorID == 0 {
		if admin, err := s.usuarioRepo.PrimeiroAdministrador(); err == nil {
			in.AbertoPorID = admin.ID
		}
	}
	return in
}

// aplicarPrazosSLA calcula os prazos de resposta/resolução a partir da
// configuração e da data de abertura. Sem config ou horas 0 → sem prazo.
func (s *OrdemServicoService) aplicarPrazosSLA(os *models.OrdemServico) {
	if s.configSvc == nil {
		return
	}
	cfg, err := s.configSvc.ObterChamados()
	if err != nil {
		return
	}
	respH, resolH := cfg.HorasSLA(string(os.Prioridade))
	if respH > 0 {
		t := os.DataAbertura.Add(time.Duration(respH) * time.Hour)
		os.PrazoRespostaEm = &t
	}
	if resolH > 0 {
		t := os.DataAbertura.Add(time.Duration(resolH) * time.Hour)
		os.PrazoResolucaoEm = &t
	}
}

// passosPadrao materializa o template em registros de checklist.
func passosPadrao() []models.OrdemServicoPasso {
	passos := make([]models.OrdemServicoPasso, 0, len(models.PassosPadraoManutencao))
	for i, desc := range models.PassosPadraoManutencao {
		passos = append(passos, models.OrdemServicoPasso{
			Ordem:     i + 1,
			Descricao: desc,
		})
	}
	return passos
}

// bloquearSeConcluida impede editar o conteúdo de um chamado já concluído. O
// status continua alterável (mudar o status reabre para edição).
func bloquearSeConcluida(os *models.OrdemServico) error {
	if os.Status == models.OSConcluida {
		return fmt.Errorf("%w: chamado concluído não pode ser editado; altere o status para reabrir", ErrRegraNegocio)
	}
	return nil
}

// Atualizar edita os dados da OS (não altera número, abertura, status nem os
// passos — estes têm endpoints próprios).
func (s *OrdemServicoService) Atualizar(id uint, in EntradaOS) (*models.OrdemServico, error) {
	os, err := s.repo.BuscarPorID(id)
	if err != nil {
		return nil, traduzErroRepo(err)
	}
	if err := bloquearSeConcluida(os); err != nil {
		return nil, err
	}
	d, err := s.validar(in)
	if err != nil {
		return nil, err
	}

	os.SetorID = in.SetorID
	os.CategoriaChamadoID = in.CategoriaChamadoID
	os.SolicitanteID = in.SolicitanteID
	// Só sobrescreve o nome do solicitante quando há servidor selecionado ou um
	// nome informado; caso contrário preserva o snapshot (ex.: chamado externo).
	if d.solicitanteNome != "" {
		os.SolicitanteNomeSnapshot = d.solicitanteNome
	} else if nome := strings.TrimSpace(in.SolicitanteNome); nome != "" {
		os.SolicitanteNomeSnapshot = nome
	}
	os.UnidadeID = in.UnidadeID
	// Atualiza o snapshot do nome da unidade quando há unidade selecionada;
	// quando desvinculada, limpa o snapshot.
	if in.UnidadeID != nil {
		os.UnidadeNomeSnapshot = d.unidadeNome
	} else {
		os.UnidadeNomeSnapshot = ""
	}
	if c := strings.TrimSpace(in.SolicitanteContato); c != "" {
		os.SolicitanteContato = c
	}
	os.DefeitoRelatado = strings.TrimSpace(in.DefeitoRelatado)
	os.Diagnostico = strings.TrimSpace(in.Diagnostico)
	os.SolucaoAplicada = strings.TrimSpace(in.SolucaoAplicada)
	os.Prioridade = d.prioridade
	os.TecnicoID = in.TecnicoID
	aplicarEquipamento(os, in, d.item)

	limparAssociacoes(os)
	if err := s.repo.Atualizar(os); err != nil {
		return nil, err
	}
	return s.repo.BuscarPorID(id)
}

// DefinirStatus altera o status da OS. Ao concluir, carimba a data de
// conclusão; ao reabrir (sair de concluída), limpa-a.
func (s *OrdemServicoService) DefinirStatus(id uint, status models.StatusOS) (*models.OrdemServico, error) {
	if !models.StatusOSValido(status) {
		ev := NovoErroValidacao()
		ev.Add("status", "Status inválido.")
		return nil, ev
	}
	os, err := s.repo.BuscarPorID(id)
	if err != nil {
		return nil, traduzErroRepo(err)
	}

	// Ao iniciar o atendimento, exige o mínimo preenchido (diagnóstico,
	// departamento, técnico e categoria). A resolução NÃO é exigida aqui.
	if status == models.OSEmAndamento && os.Status != models.OSEmAndamento {
		if ev := validarParaAndamento(os); ev != nil {
			return nil, ev
		}
	}

	// Ao concluir, a solução aplicada (resolução) passa a ser obrigatória.
	if status == models.OSConcluida && os.Status != models.OSConcluida {
		if strings.TrimSpace(os.SolucaoAplicada) == "" {
			ev := NovoErroValidacao()
			ev.Add("solucao_aplicada", "Descreva a solução aplicada antes de concluir o chamado.")
			return nil, ev
		}
	}

	statusAnterior := os.Status

	os.Status = status
	if status == models.OSConcluida {
		agora := time.Now().UTC()
		os.DataConclusao = &agora
	} else {
		os.DataConclusao = nil
	}

	limparAssociacoes(os)
	if err := s.repo.Atualizar(os); err != nil {
		return nil, err
	}
	atualizada, err := s.repo.BuscarPorID(id)
	if err != nil {
		return nil, err
	}
	if s.notif != nil {
		s.notif.NotificarStatus(atualizada)
	}
	if statusAnterior != status {
		s.registrarEvento(id, "status",
			fmt.Sprintf("Status: %s → %s", statusAnterior, status), "")
		// Ao encerrar um chamado de WhatsApp, avisa o contato e encerra a
		// conversa no mensageiro (mensagem de saída).
		encerrou := status == models.OSConcluida || status == models.OSCancelada
		if encerrou {
			if atualizada.Origem == "whatsapp" && s.mensageiro != nil {
				log.Printf("[zapgov] encerramento OS %s: enviando aviso ao contato", atualizada.Numero)
				texto := s.textoEncerramento(atualizada)
				s.mensageiro.EnviarSistema(atualizada.ID, texto)
				// Tira a conversa do modo relay: próxima msg volta ao bot.
				s.mensageiro.EncerrarRelayWhatsApp(atualizada.SolicitanteContato)
			} else {
				log.Printf("[zapgov] encerramento OS %s NÃO enviado: origem=%q mensageiro=%v",
					atualizada.Numero, atualizada.Origem, s.mensageiro != nil)
			}
		}
	}
	return atualizada, nil
}

// validarParaAndamento garante o mínimo preenchido antes de iniciar o
// atendimento (status "em_andamento"): diagnóstico, departamento (setor),
// técnico e categoria. A solução aplicada (resolução) NÃO entra — só ao concluir.
func validarParaAndamento(os *models.OrdemServico) *ErroValidacao {
	ev := NovoErroValidacao()
	if strings.TrimSpace(os.Diagnostico) == "" {
		ev.Add("diagnostico", "Preencha o diagnóstico antes de iniciar o atendimento.")
	}
	if os.SetorID == nil {
		ev.Add("setor_id", "Defina o departamento antes de iniciar o atendimento.")
	}
	if os.TecnicoID == nil {
		ev.Add("tecnico_id", "Atribua um técnico antes de iniciar o atendimento.")
	}
	if os.CategoriaChamadoID == nil {
		ev.Add("categoria_chamado_id", "Classifique a categoria antes de iniciar o atendimento.")
	}
	if ev.TemErros() {
		return ev
	}
	return nil
}

// textoEncerramento monta a mensagem enviada ao contato ao encerrar o chamado.
func (s *OrdemServicoService) textoEncerramento(os *models.OrdemServico) string {
	if os.Status == models.OSCancelada {
		return fmt.Sprintf("Seu chamado %s foi cancelado. Se precisar, é só chamar novamente. Atenciosamente, Suporte de T.I.", os.Numero)
	}
	return fmt.Sprintf("✅ Seu chamado %s foi resolvido e encerrado. Obrigado pelo contato! Suporte de T.I.", os.Numero)
}

// AtribuirTecnico define (ou remove, com 0) o técnico responsável pelo chamado.
func (s *OrdemServicoService) AtribuirTecnico(id, tecnicoID uint) (*models.OrdemServico, error) {
	os, err := s.repo.BuscarPorID(id)
	if err != nil {
		return nil, traduzErroRepo(err)
	}
	nome := ""
	if tecnicoID != 0 {
		u, err := s.usuarioRepo.BuscarPorID(tecnicoID)
		if err != nil {
			ev := NovoErroValidacao()
			ev.Add("tecnico_id", "Técnico não encontrado.")
			return nil, ev
		}
		nome = u.Nome
		os.TecnicoID = &tecnicoID
	} else {
		os.TecnicoID = nil
	}
	limparAssociacoes(os)
	if err := s.repo.Atualizar(os); err != nil {
		return nil, err
	}
	if tecnicoID != 0 {
		s.registrarEvento(id, "atribuicao", "Técnico atribuído: "+nome, "")
	} else {
		s.registrarEvento(id, "atribuicao", "Técnico removido", "")
	}
	return s.repo.BuscarPorID(id)
}

// Classificar define departamento (setor), categoria e/ou prioridade do
// chamado. Campos nil não são alterados; setor/categoria com zero limpam.
func (s *OrdemServicoService) Classificar(id uint, setorID, categoriaID *uint, prioridade *string) (*models.OrdemServico, error) {
	os, err := s.repo.BuscarPorID(id)
	if err != nil {
		return nil, traduzErroRepo(err)
	}
	if err := bloquearSeConcluida(os); err != nil {
		return nil, err
	}
	if prioridade != nil {
		p := models.PrioridadeOS(*prioridade)
		if p != models.PrioridadeBaixa && p != models.PrioridadeNormal && p != models.PrioridadeAlta {
			ev := NovoErroValidacao()
			ev.Add("prioridade", "Prioridade inválida.")
			return nil, ev
		}
		os.Prioridade = p
	}
	if setorID != nil {
		if *setorID == 0 {
			os.SetorID = nil
		} else {
			if _, err := s.setorRepo.BuscarPorID(*setorID); err != nil {
				ev := NovoErroValidacao()
				ev.Add("setor_id", "Departamento não encontrado.")
				return nil, ev
			}
			os.SetorID = setorID
		}
	}
	if categoriaID != nil {
		if *categoriaID == 0 {
			os.CategoriaChamadoID = nil
		} else if s.catRepo != nil {
			if _, err := s.catRepo.BuscarPorID(*categoriaID); err != nil {
				ev := NovoErroValidacao()
				ev.Add("categoria_chamado_id", "Categoria não encontrada.")
				return nil, ev
			}
			os.CategoriaChamadoID = categoriaID
		}
	}
	limparAssociacoes(os)
	if err := s.repo.Atualizar(os); err != nil {
		return nil, err
	}
	s.registrarEvento(id, "classificacao", "Departamento/Categoria atualizados", "")
	// Aplica o checklist padrão da categoria (se a OS ainda não tiver passos).
	if os.CategoriaChamadoID != nil {
		s.aplicarChecklistCategoria(id, *os.CategoriaChamadoID)
	}
	return s.repo.BuscarPorID(id)
}

// passosDaCategoria devolve o checklist modelo da categoria como passos novos
// (vazio se a categoria não tem modelo).
func (s *OrdemServicoService) passosDaCategoria(categoriaID uint) []models.OrdemServicoPasso {
	if s.catRepo == nil {
		return nil
	}
	cat, err := s.catRepo.BuscarPorID(categoriaID)
	if err != nil || len(cat.ChecklistPadrao) == 0 {
		return nil
	}
	passos := make([]models.OrdemServicoPasso, 0, len(cat.ChecklistPadrao))
	for i, desc := range cat.ChecklistPadrao {
		passos = append(passos, models.OrdemServicoPasso{Ordem: i + 1, Descricao: desc})
	}
	return passos
}

// checklistIntocado indica que a equipe ainda não mexeu no checklist (nenhum
// passo concluído nem com observação) — seguro para substituir pelo modelo.
func checklistIntocado(passos []models.OrdemServicoPasso) bool {
	for _, p := range passos {
		if p.Concluido || strings.TrimSpace(p.Observacao) != "" {
			return false
		}
	}
	return true
}

// aplicarChecklistCategoria troca o checklist da OS pelo modelo da categoria,
// desde que a equipe ainda não tenha mexido nele.
func (s *OrdemServicoService) aplicarChecklistCategoria(osID, categoriaID uint) {
	passos := s.passosDaCategoria(categoriaID)
	if len(passos) == 0 {
		return
	}
	os, err := s.repo.BuscarPorID(osID)
	if err != nil || !checklistIntocado(os.Passos) {
		return
	}
	_ = s.repo.SubstituirPassos(osID, passos)
}

// Avaliar registra a avaliação do solicitante (nota 1–5 + comentário). Só é
// permitida em chamados concluídos.
func (s *OrdemServicoService) Avaliar(id uint, nota int, comentario string) (*models.OrdemServico, error) {
	os, err := s.repo.BuscarPorID(id)
	if err != nil {
		return nil, traduzErroRepo(err)
	}
	if os.Status != models.OSConcluida {
		return nil, fmt.Errorf("%w: só é possível avaliar um chamado concluído", ErrRegraNegocio)
	}
	if nota < 1 || nota > 5 {
		ev := NovoErroValidacao()
		ev.Add("nota", "A nota deve ser de 1 a 5.")
		return nil, ev
	}
	n := nota
	agora := time.Now().UTC()
	os.AvaliacaoNota = &n
	os.AvaliacaoComentario = strings.TrimSpace(comentario)
	os.AvaliadoEm = &agora
	limparAssociacoes(os)
	if err := s.repo.Atualizar(os); err != nil {
		return nil, err
	}
	s.registrarEvento(id, "avaliacao", fmt.Sprintf("Avaliado: %d de 5", nota), "")
	return s.repo.BuscarPorID(id)
}

// Reabrir volta um chamado concluído para "aberta" (solicitante não resolveu).
func (s *OrdemServicoService) Reabrir(id uint, motivo string) (*models.OrdemServico, error) {
	os, err := s.repo.BuscarPorID(id)
	if err != nil {
		return nil, traduzErroRepo(err)
	}
	if os.Status != models.OSConcluida {
		return nil, fmt.Errorf("%w: só é possível reabrir um chamado concluído", ErrRegraNegocio)
	}
	os.Status = models.OSAberta
	os.DataConclusao = nil
	limparAssociacoes(os)
	if err := s.repo.Atualizar(os); err != nil {
		return nil, err
	}
	atualizada, err := s.repo.BuscarPorID(id)
	if err != nil {
		return nil, err
	}
	if s.notif != nil {
		s.notif.NotificarReaberto(atualizada, strings.TrimSpace(motivo))
	}
	desc := "Chamado reaberto"
	if m := strings.TrimSpace(motivo); m != "" {
		desc = "Reaberto: " + m
	}
	s.registrarEvento(id, "reaberto", desc, "")
	return atualizada, nil
}

// PassoEntrada é um item do checklist recebido do cliente.
type PassoEntrada struct {
	Descricao  string
	Concluido  bool
	Observacao string
}

// SalvarPassos substitui todo o checklist da OS pelo conjunto informado.
func (s *OrdemServicoService) SalvarPassos(id uint, entradas []PassoEntrada) (*models.OrdemServico, error) {
	os, err := s.repo.BuscarPorID(id)
	if err != nil {
		return nil, traduzErroRepo(err)
	}
	if err := bloquearSeConcluida(os); err != nil {
		return nil, err
	}

	passos := make([]models.OrdemServicoPasso, 0, len(entradas))
	ordem := 1
	for _, e := range entradas {
		desc := strings.TrimSpace(e.Descricao)
		if desc == "" {
			continue
		}
		passos = append(passos, models.OrdemServicoPasso{
			Ordem:      ordem,
			Descricao:  desc,
			Concluido:  e.Concluido,
			Observacao: strings.TrimSpace(e.Observacao),
		})
		ordem++
	}

	if err := s.repo.SubstituirPassos(id, passos); err != nil {
		return nil, err
	}
	return s.repo.BuscarPorID(id)
}

// BuscarPorReferenciaExterna / BuscarAbertaPorContato: usados pela integração
// para achar o chamado ao receber uma mensagem do WhatsApp.
func (s *OrdemServicoService) BuscarPorReferenciaExterna(ref string) (*models.OrdemServico, error) {
	return s.repo.BuscarPorReferenciaExterna(ref)
}

func (s *OrdemServicoService) BuscarAbertaPorContato(contato string) (*models.OrdemServico, error) {
	return s.repo.BuscarAbertaPorContato(contato)
}

// ListarPorContato devolve os chamados (abertos e fechados) de um telefone,
// mais recentes primeiro — usado no "Retomar chamado" do bot.
func (s *OrdemServicoService) ListarPorContato(contato string, limite int) ([]models.OrdemServico, error) {
	if limite <= 0 {
		limite = 10
	}
	lista, _, err := s.repo.Listar(repositories.FiltroOrdemServico{
		Contato: strings.TrimSpace(contato),
		Pagina:  1,
		Tamanho: limite,
	})
	return lista, err
}

func (s *OrdemServicoService) BuscarPorID(id uint) (*models.OrdemServico, error) {
	os, err := s.repo.BuscarPorID(id)
	if err != nil {
		return nil, traduzErroRepo(err)
	}
	return os, nil
}

// GarantirContato preenche telefone/nome do solicitante num chamado que ainda
// não os tem (ex.: chamado de WhatsApp criado por um evento sem telefone).
// Necessário para a resposta da equipe conseguir voltar ao contato.
// DefinirContato grava/atualiza o contato de WhatsApp do solicitante na OS
// (usado para "chamar o contato" em chamados abertos manualmente). Habilita o
// envio de template e a conversa pelo WhatsApp.
func (s *OrdemServicoService) DefinirContato(osID uint, contato, nome string) (*models.OrdemServico, error) {
	c := strings.TrimSpace(contato)
	if c == "" {
		ev := NovoErroValidacao()
		ev.Add("contato", "Informe o telefone/WhatsApp do contato.")
		return nil, ev
	}
	os, err := s.repo.BuscarPorID(osID)
	if err != nil {
		return nil, traduzErroRepo(err)
	}
	os.SolicitanteContato = c
	if n := strings.TrimSpace(nome); n != "" && strings.TrimSpace(os.SolicitanteNomeSnapshot) == "" {
		os.SolicitanteNomeSnapshot = n
	}
	limparAssociacoes(os)
	if err := s.repo.Atualizar(os); err != nil {
		return nil, err
	}
	s.registrarEvento(osID, "contato", "Contato de WhatsApp definido", "")
	return s.repo.BuscarPorID(osID)
}

func (s *OrdemServicoService) GarantirContato(osID uint, telefone, nome string) {
	if strings.TrimSpace(telefone) == "" {
		return
	}
	os, err := s.repo.BuscarPorID(osID)
	if err != nil {
		return
	}
	mudou := false
	if strings.TrimSpace(os.SolicitanteContato) == "" {
		os.SolicitanteContato = strings.TrimSpace(telefone)
		mudou = true
	}
	if strings.TrimSpace(os.SolicitanteNomeSnapshot) == "" && strings.TrimSpace(nome) != "" {
		os.SolicitanteNomeSnapshot = strings.TrimSpace(nome)
		mudou = true
	}
	if mudou {
		_ = s.repo.Atualizar(os)
	}
}

func (s *OrdemServicoService) Listar(f repositories.FiltroOrdemServico) ([]models.OrdemServico, int64, error) {
	return s.repo.Listar(f)
}

// Excluir remove uma OS aberta por engano (admin). Só permite quando a OS ainda
// não teve andamento (status aberta ou cancelada), preservando o histórico de
// atendimentos efetivos.
func (s *OrdemServicoService) Excluir(id uint) error {
	os, err := s.repo.BuscarPorID(id)
	if err != nil {
		return traduzErroRepo(err)
	}
	if os.Status != models.OSAberta && os.Status != models.OSCancelada {
		return fmt.Errorf("%w: não é possível excluir uma OS em andamento ou concluída; cancele-a antes", ErrRegraNegocio)
	}
	return s.repo.Remover(id)
}

// GerarPDF produz o documento da OS. passosExtra são acrescentados ao final do
// checklist apenas no documento (não são persistidos).
func (s *OrdemServicoService) GerarPDF(id uint, passosExtra []string) ([]byte, *models.OrdemServico, error) {
	os, err := s.BuscarPorID(id)
	if err != nil {
		return nil, nil, err
	}
	pdf, err := PDFOrdemServico(os, passosExtra, s.cfg)
	if err != nil {
		return nil, nil, err
	}
	return pdf, os, nil
}

// limparAssociacoes zera os ponteiros de associação antes de um Save, para que
// o GORM atualize apenas as colunas da própria OS (sem upsert em Item, Setor,
// Servidor, Usuário ou nos Passos).
func limparAssociacoes(os *models.OrdemServico) {
	os.Item = nil
	os.Setor = nil
	os.CategoriaChamado = nil
	os.Solicitante = nil
	os.Tecnico = nil
	os.AbertoPor = nil
	os.Passos = nil
	os.Atributos = nil
}
