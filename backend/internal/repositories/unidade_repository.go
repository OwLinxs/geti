package repositories

import (
	"errors"

	"github.com/pmfb/sige-ti/internal/models"
	"gorm.io/gorm"
)

type UnidadeRepository interface {
	Criar(u *models.Unidade) error
	BuscarPorID(id uint) (*models.Unidade, error)
	// Listar retorna todas as unidades; apenasAtivas filtra as desativadas.
	Listar(apenasAtivas bool) ([]models.Unidade, error)
	Atualizar(u *models.Unidade) error
	Remover(id uint) error
	ContarChamados(unidadeID uint) (int64, error)
}

type unidadeRepository struct {
	db *gorm.DB
}

func NewUnidadeRepository(db *gorm.DB) UnidadeRepository {
	return &unidadeRepository{db: db}
}

func (r *unidadeRepository) Criar(u *models.Unidade) error {
	return r.db.Create(u).Error
}

func (r *unidadeRepository) BuscarPorID(id uint) (*models.Unidade, error) {
	var u models.Unidade
	if err := r.db.First(&u, id).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNaoEncontrado
		}
		return nil, err
	}
	return &u, nil
}

func (r *unidadeRepository) Listar(apenasAtivas bool) ([]models.Unidade, error) {
	var us []models.Unidade
	q := r.db.Order("nome ASC")
	if apenasAtivas {
		q = q.Where("ativo = ?", true)
	}
	if err := q.Find(&us).Error; err != nil {
		return nil, err
	}
	return us, nil
}

func (r *unidadeRepository) Atualizar(u *models.Unidade) error {
	return r.db.Save(u).Error
}

func (r *unidadeRepository) Remover(id uint) error {
	return r.db.Delete(&models.Unidade{}, id).Error
}

func (r *unidadeRepository) ContarChamados(unidadeID uint) (int64, error) {
	var n int64
	err := r.db.Model(&models.OrdemServico{}).Where("unidade_id = ?", unidadeID).Count(&n).Error
	return n, err
}
