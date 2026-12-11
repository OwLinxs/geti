package models

import "time"

// Servidor é a pessoa (servidor público) responsável por equipamentos e que
// abre chamados no portal do solicitante.
//
// LGPD: coletamos nome, matrícula e (para o acesso ao portal) e-mail
// institucional. A senha é guardada apenas em hash. NÃO armazenamos CPF, RG,
// endereço, telefone ou qualquer dado sensível.
type Servidor struct {
	Base
	Nome      string `gorm:"size:120;not null;index" json:"nome"`
	Matricula string `gorm:"size:40;uniqueIndex;not null" json:"matricula"`
	SetorID   *uint  `gorm:"index" json:"setor_id,omitempty"` // lotação atual (opcional)
	Setor     *Setor `gorm:"foreignKey:SetorID" json:"setor,omitempty"`
	Ativo     bool   `gorm:"not null;default:true" json:"ativo"`

	// Acesso ao portal do solicitante (login próprio do servidor). O e-mail e a
	// liberação (AcessoPortal) são cadastrados sob controle do administrador; o
	// servidor define a senha no primeiro acesso provando matrícula + e-mail.
	// Email é ponteiro para permitir NULL (uniqueIndex ignora NULLs → vários
	// servidores sem e-mail convivem). Senha só em hash; nunca serializada.
	Email           *string    `gorm:"size:160;uniqueIndex" json:"email,omitempty"`
	SenhaHash       string     `gorm:"size:255" json:"-"`
	AcessoPortal    bool       `gorm:"not null;default:false" json:"acesso_portal"`
	SenhaDefinidaEm *time.Time `json:"senha_definida_em,omitempty"`
}

func (Servidor) TableName() string { return "servidores" }
