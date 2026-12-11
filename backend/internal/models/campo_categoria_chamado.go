package models

// CampoCategoriaChamado é a definição de um campo customizado preenchido ao
// ABRIR um chamado de uma categoria. Ex.: categoria "Impressora" com os campos
// "Modelo" (texto) e "Anda em rede?" (booleano). Reusa o enum TipoCampo dos
// campos de categoria de item.
type CampoCategoriaChamado struct {
	Base
	// Índice composto único (categoria_chamado_id, chave).
	CategoriaChamadoID uint      `gorm:"not null;index:idx_campo_catcham_chave,unique,priority:1" json:"categoria_chamado_id"`
	Chave              string    `gorm:"size:80;not null;index:idx_campo_catcham_chave,unique,priority:2" json:"chave"`
	Nome               string    `gorm:"size:80;not null" json:"nome"`
	Tipo               TipoCampo `gorm:"size:20;not null;default:texto" json:"tipo"`
	// Opcoes guarda as opções do tipo "lista", uma por linha.
	Opcoes      string `gorm:"size:1000" json:"opcoes,omitempty"`
	Obrigatorio bool   `gorm:"not null;default:false" json:"obrigatorio"`
	Ordem       int    `gorm:"not null;default:0" json:"ordem"`
}

func (CampoCategoriaChamado) TableName() string { return "campos_categoria_chamado" }

// OrdemServicoAtributo guarda o valor de um campo customizado numa OS. O valor
// é sempre texto; a conversão por Tipo fica na apresentação.
type OrdemServicoAtributo struct {
	Base
	OrdemServicoID uint                   `gorm:"not null;index:idx_os_campo,unique,priority:1" json:"ordem_servico_id"`
	CampoID        uint                   `gorm:"not null;index:idx_os_campo,unique,priority:2" json:"campo_id"`
	Campo          *CampoCategoriaChamado `gorm:"foreignKey:CampoID" json:"campo,omitempty"`
	Valor          string                 `gorm:"size:1000" json:"valor"`
}

func (OrdemServicoAtributo) TableName() string { return "ordem_servico_atributos" }
