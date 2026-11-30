package models

// ItemFoto é uma foto (ou anexo de imagem/PDF) de um item — por exemplo, a foto
// tirada no momento do tombamento do patrimônio. O arquivo é guardado em disco;
// o acesso é feito por link assinado (HMAC), nunca pelo caminho direto.
type ItemFoto struct {
	Base

	ItemID uint `gorm:"not null;index" json:"item_id"`

	Nome    string `gorm:"size:200" json:"nome"`
	Tipo    string `gorm:"size:100" json:"tipo"`
	Caminho string `gorm:"size:400" json:"-"`
	Tamanho int64  `gorm:"default:0" json:"tamanho"`
	Legenda string `gorm:"size:200" json:"legenda,omitempty"`

	// Autoria: quem anexou a foto (nulo se sem sessão).
	CadastradoPorID *uint    `gorm:"index" json:"cadastrado_por_id,omitempty"`
	CadastradoPor   *Usuario `gorm:"foreignKey:CadastradoPorID" json:"cadastrado_por,omitempty"`
}

func (ItemFoto) TableName() string { return "item_fotos" }
