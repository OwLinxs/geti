package models

// Unidade representa um LOCAL externo de origem de chamado quando não há um
// servidor nominalmente identificado (ex.: UPA, posto de saúde, escola, um
// bairro/região como "Cidade Norte"). Serve para abrir e agrupar chamados por
// unidade de atendimento e produzir relatórios por local.
//
// Não confundir com Setor: Setor é a estrutura organizacional interna
// (Secretarias/Departamentos) à qual itens e servidores se vinculam; Unidade é
// o ponto de atendimento/origem do chamado.
type Unidade struct {
	Base
	Nome       string `gorm:"size:120;uniqueIndex;not null" json:"nome"`
	Sigla      string `gorm:"size:20;index" json:"sigla,omitempty"`
	Endereco   string `gorm:"size:200" json:"endereco,omitempty"`
	Telefone   string `gorm:"size:40" json:"telefone,omitempty"`
	Observacao string `gorm:"size:300" json:"observacao,omitempty"`
	// Ativo controla se a unidade aparece como opção na abertura de chamados.
	// Unidades desativadas são preservadas para manter o histórico dos chamados.
	Ativo bool `gorm:"not null;default:true;index" json:"ativo"`
}

func (Unidade) TableName() string { return "unidades" }
