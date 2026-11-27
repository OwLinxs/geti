package models

import (
	"time"

	"gorm.io/gorm"
)

// EstadoConservacao descreve o estado físico do item.
type EstadoConservacao string

const (
	EstadoNovo       EstadoConservacao = "novo"
	EstadoBom        EstadoConservacao = "bom"
	EstadoRegular    EstadoConservacao = "regular"
	EstadoInservivel EstadoConservacao = "inservivel"
)

// EstadoConservacaoValido valida o estado informado.
func EstadoConservacaoValido(e EstadoConservacao) bool {
	switch e {
	case EstadoNovo, EstadoBom, EstadoRegular, EstadoInservivel:
		return true
	}
	return false
}

// Item representa tanto bens permanentes (controle
// unitário) quanto materiais de consumo (controle por quantidade/estoque
// mínimo). A distinção vem da Categoria.Consumivel; o número oficial de
// patrimônio pode ser preenchido depois do recebimento.
//
// Regras de estoque:
//   - Consumível: Quantidade reflete o saldo atual; EstoqueMinimo dispara
//     alerta quando Quantidade < EstoqueMinimo.
//   - Patrimoniado: Quantidade normalmente é 1; o controle é unitário.
//
// Baixa patrimonial (decisão de negócio): NÃO é soft delete. O item
// permanece visível, com Baixado=true, EstadoConservacao=inservivel e
// a movimentação de baixa registrada no histórico (rastreabilidade total).
type Item struct {
	Base

	Descricao   string     `gorm:"size:200;not null;index" json:"descricao"`
	CategoriaID uint       `gorm:"not null;index" json:"categoria_id"`
	Categoria   *Categoria `gorm:"foreignKey:CategoriaID" json:"categoria,omitempty"`

	// Identificação patrimonial (opcionais para consumíveis).
	NumeroPatrimonio *string `gorm:"size:60;uniqueIndex" json:"numero_patrimonio,omitempty"`
	NumeroSerie      *string `gorm:"size:80;index" json:"numero_serie,omitempty"`
	// LoteCodigo agrupa unidades cadastradas no mesmo recebimento. O código
	// interno de cada unidade é derivado do ID, independentemente do tombamento.
	LoteCodigo string `gorm:"size:40;index" json:"lote_codigo,omitempty"`
	Marca      string `gorm:"size:80" json:"marca"`
	Modelo     string `gorm:"size:80" json:"modelo"`

	EstadoConservacao EstadoConservacao `gorm:"size:20;not null;default:bom;index" json:"estado_conservacao"`

	// Controle de estoque (relevante para consumíveis; patrimoniados = 1).
	Quantidade    int `gorm:"not null;default:0" json:"quantidade"`
	EstoqueMinimo int `gorm:"not null;default:0" json:"estoque_minimo"`

	// Localização e responsabilidade atuais.
	SetorID       *uint     `gorm:"index" json:"setor_id,omitempty"`
	Setor         *Setor    `gorm:"foreignKey:SetorID" json:"setor,omitempty"`
	ResponsavelID *uint     `gorm:"index" json:"responsavel_id,omitempty"`
	Responsavel   *Servidor `gorm:"foreignKey:ResponsavelID" json:"responsavel,omitempty"`

	// Dados de aquisição (valor opcional).
	DataAquisicao *time.Time `json:"data_aquisicao,omitempty"`
	Valor         *float64   `json:"valor,omitempty"`

	// Compra pública (bens permanentes): número do empenho e do processo
	// administrativo que originou a aquisição. Opcionais; só fazem sentido para
	// patrimoniados, não para consumíveis.
	NumeroEmpenho          string `gorm:"size:40" json:"numero_empenho,omitempty"`
	ProcessoAdministrativo string `gorm:"size:60" json:"processo_administrativo,omitempty"`

	// Garantia: data de término (opcional). Dispara alerta de vencimento.
	GarantiaAte *time.Time `gorm:"index" json:"garantia_ate,omitempty"`
	// Controle interno do alerta de garantia (evita notificação repetida). É
	// zerado quando GarantiaAte muda.
	AlertaGarantiaEnviado bool `gorm:"not null;default:false" json:"-"`

	// Reservável: equipamento disponível para reserva/alocação temporária
	// (entra no pool da aba Reservas).
	Reservavel bool `gorm:"not null;default:false;index" json:"reservavel"`

	// Autoria do cadastro: quem registrou o patrimônio no sistema. Preenchido no
	// Criar/CriarLote a partir do usuário autenticado. Nulo em itens antigos ou
	// criados por integração/importação (sem sessão). Aparece na linha do tempo.
	CadastradoPorID *uint    `gorm:"index" json:"cadastrado_por_id,omitempty"`
	CadastradoPor   *Usuario `gorm:"foreignKey:CadastradoPorID" json:"cadastrado_por,omitempty"`

	// Flag de baixa patrimonial (mantém item visível, rastreável).
	Baixado     bool       `gorm:"not null;default:false;index" json:"baixado"`
	DataBaixa   *time.Time `json:"data_baixa,omitempty"`
	MotivoBaixa string     `gorm:"size:255" json:"motivo_baixa,omitempty"`

	// Soft delete EXCLUSIVO para correção de cadastro errado (admin), e somente
	// quando o item NÃO tem histórico (movimentações/termos). Não confundir com
	// baixa patrimonial: a baixa preserva o item visível e rastreável; este
	// soft delete remove da lista um registro criado por engano. GORM filtra
	// automaticamente registros com DeletedAt preenchido.
	DeletadoEm gorm.DeletedAt `gorm:"index" json:"-"`

	// Atributos: valores dos campos customizados da categoria (ex.: Processador,
	// Memória). Carregados sob demanda (detalhe do item).
	Atributos []ItemAtributo `gorm:"foreignKey:ItemID" json:"atributos,omitempty"`
}

func (Item) TableName() string { return "itens" }

// EstoqueAbaixoDoMinimo indica se o item (consumível) está em alerta.
func (i *Item) EstoqueAbaixoDoMinimo() bool {
	return i.EstoqueMinimo > 0 && i.Quantidade < i.EstoqueMinimo
}
