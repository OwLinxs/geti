package repositories

import (
	"errors"

	"github.com/pmfb/sige-ti/internal/models"
	"gorm.io/gorm"
)

type ItemFotoRepository interface {
	Criar(f *models.ItemFoto) error
	ListarPorItem(itemID uint) ([]models.ItemFoto, error)
	BuscarPorID(id uint) (*models.ItemFoto, error)
	Remover(id uint) error
}

type itemFotoRepository struct {
	db *gorm.DB
}

func NewItemFotoRepository(db *gorm.DB) ItemFotoRepository {
	return &itemFotoRepository{db: db}
}

func (r *itemFotoRepository) Criar(f *models.ItemFoto) error {
	return r.db.Create(f).Error
}

func (r *itemFotoRepository) ListarPorItem(itemID uint) ([]models.ItemFoto, error) {
	var fotos []models.ItemFoto
	err := r.db.
		Preload("CadastradoPor").
		Where("item_id = ?", itemID).
		Order("criado_em ASC").
		Find(&fotos).Error
	if err != nil {
		return nil, err
	}
	return fotos, nil
}

func (r *itemFotoRepository) BuscarPorID(id uint) (*models.ItemFoto, error) {
	var f models.ItemFoto
	if err := r.db.Preload("CadastradoPor").First(&f, id).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNaoEncontrado
		}
		return nil, err
	}
	return &f, nil
}

func (r *itemFotoRepository) Remover(id uint) error {
	return r.db.Delete(&models.ItemFoto{}, id).Error
}
