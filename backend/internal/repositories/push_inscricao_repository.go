package repositories

import (
	"github.com/pmfb/sige-ti/internal/models"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// PushInscricaoRepository guarda as inscrições Web Push dos usuários.
type PushInscricaoRepository interface {
	// Upsert grava/atualiza pela chave única Endpoint (reinscrição do mesmo
	// navegador não duplica).
	Upsert(i *models.PushInscricao) error
	RemoverPorEndpoint(endpoint string) error
	ListarPorUsuarios(usuarioIDs []uint) ([]models.PushInscricao, error)
}

type pushInscricaoRepository struct {
	db *gorm.DB
}

func NewPushInscricaoRepository(db *gorm.DB) PushInscricaoRepository {
	return &pushInscricaoRepository{db: db}
}

func (r *pushInscricaoRepository) Upsert(i *models.PushInscricao) error {
	return r.db.Clauses(clause.OnConflict{
		Columns:   []clause.Column{{Name: "endpoint"}},
		DoUpdates: clause.AssignmentColumns([]string{"usuario_id", "p256dh", "auth", "user_agent", "updated_at"}),
	}).Create(i).Error
}

func (r *pushInscricaoRepository) RemoverPorEndpoint(endpoint string) error {
	return r.db.Where("endpoint = ?", endpoint).Delete(&models.PushInscricao{}).Error
}

func (r *pushInscricaoRepository) ListarPorUsuarios(usuarioIDs []uint) ([]models.PushInscricao, error) {
	if len(usuarioIDs) == 0 {
		return nil, nil
	}
	var is []models.PushInscricao
	err := r.db.Where("usuario_id IN ?", usuarioIDs).Find(&is).Error
	if err != nil {
		return nil, err
	}
	return is, nil
}
