package repositories

import (
	"errors"

	"github.com/pmfb/sige-ti/internal/models"
	"gorm.io/gorm"
)

// CampoCategoriaChamadoRepository gerencia as definições de campos customizados
// por categoria de chamado e os valores (atributos) desses campos nas OS.
type CampoCategoriaChamadoRepository interface {
	ListarPorCategoria(categoriaID uint) ([]models.CampoCategoriaChamado, error)
	BuscarPorID(id uint) (*models.CampoCategoriaChamado, error)
	Criar(c *models.CampoCategoriaChamado) error
	Atualizar(c *models.CampoCategoriaChamado) error
	Remover(id uint) error
	// SubstituirAtributosDaOS troca todos os atributos da OS pelos informados.
	SubstituirAtributosDaOS(osID uint, atributos []models.OrdemServicoAtributo) error
}

type campoCategoriaChamadoRepository struct {
	db *gorm.DB
}

func NewCampoCategoriaChamadoRepository(db *gorm.DB) CampoCategoriaChamadoRepository {
	return &campoCategoriaChamadoRepository{db: db}
}

func (r *campoCategoriaChamadoRepository) ListarPorCategoria(categoriaID uint) ([]models.CampoCategoriaChamado, error) {
	var cs []models.CampoCategoriaChamado
	err := r.db.Where("categoria_chamado_id = ?", categoriaID).
		Order("ordem ASC, id ASC").
		Find(&cs).Error
	if err != nil {
		return nil, err
	}
	return cs, nil
}

func (r *campoCategoriaChamadoRepository) BuscarPorID(id uint) (*models.CampoCategoriaChamado, error) {
	var c models.CampoCategoriaChamado
	if err := r.db.First(&c, id).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNaoEncontrado
		}
		return nil, err
	}
	return &c, nil
}

func (r *campoCategoriaChamadoRepository) Criar(c *models.CampoCategoriaChamado) error {
	return r.db.Create(c).Error
}

func (r *campoCategoriaChamadoRepository) Atualizar(c *models.CampoCategoriaChamado) error {
	return r.db.Save(c).Error
}

func (r *campoCategoriaChamadoRepository) Remover(id uint) error {
	return r.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("campo_id = ?", id).Delete(&models.OrdemServicoAtributo{}).Error; err != nil {
			return err
		}
		return tx.Delete(&models.CampoCategoriaChamado{}, id).Error
	})
}

func (r *campoCategoriaChamadoRepository) SubstituirAtributosDaOS(osID uint, atributos []models.OrdemServicoAtributo) error {
	return r.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("ordem_servico_id = ?", osID).Delete(&models.OrdemServicoAtributo{}).Error; err != nil {
			return err
		}
		if len(atributos) == 0 {
			return nil
		}
		for i := range atributos {
			atributos[i].OrdemServicoID = osID
		}
		return tx.Create(&atributos).Error
	})
}
