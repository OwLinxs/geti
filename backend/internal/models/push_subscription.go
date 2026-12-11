package models

// PushInscricao guarda uma inscrição Web Push (Push API) de um usuário da
// equipe, para notificação no navegador/PWA. Um usuário pode ter várias
// (um por dispositivo/navegador). O Endpoint é único — reinscrições do mesmo
// navegador atualizam a mesma linha.
type PushInscricao struct {
	Base
	UsuarioID uint   `gorm:"not null;index" json:"usuario_id"`
	Endpoint  string `gorm:"size:600;not null;uniqueIndex" json:"endpoint"`
	P256dh    string `gorm:"size:255;not null" json:"-"`
	Auth      string `gorm:"size:255;not null" json:"-"`
	UserAgent string `gorm:"size:255" json:"user_agent,omitempty"`
}

func (PushInscricao) TableName() string { return "push_inscricoes" }
