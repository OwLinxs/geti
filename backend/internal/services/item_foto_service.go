package services

import (
	"mime/multipart"
	"os"
	"path/filepath"
	"strings"

	"github.com/pmfb/sige-ti/internal/config"
	"github.com/pmfb/sige-ti/internal/models"
	"github.com/pmfb/sige-ti/internal/repositories"
)

// ItemFotoService gerencia as fotos/anexos de imagem de um item (ex.: foto do
// equipamento no tombamento). Reusa o upload seguro compartilhado e grava os
// arquivos em um subdiretório próprio dentro de AnexosDir.
type ItemFotoService struct {
	repo     repositories.ItemFotoRepository
	itemRepo repositories.ItemRepository
	cfg      *config.Config
}

func NewItemFotoService(repo repositories.ItemFotoRepository, itemRepo repositories.ItemRepository, cfg *config.Config) *ItemFotoService {
	return &ItemFotoService{repo: repo, itemRepo: itemRepo, cfg: cfg}
}

// dir devolve o diretório de fotos de itens.
func (s *ItemFotoService) dir() string {
	return filepath.Join(s.cfg.AnexosDir, "itens")
}

// Adicionar valida o item, salva o arquivo enviado e registra a foto.
func (s *ItemFotoService) Adicionar(itemID uint, fh *multipart.FileHeader, legenda string, usuarioID *uint) (*models.ItemFoto, error) {
	if _, err := s.itemRepo.BuscarPorID(itemID); err != nil {
		return nil, traduzErroRepo(err)
	}
	arq, err := SalvarUpload(s.dir(), fh)
	if err != nil {
		return nil, err
	}
	// Só imagens e PDF fazem sentido como "foto" do patrimônio.
	if !strings.HasPrefix(arq.Tipo, "image/") && arq.Tipo != "application/pdf" {
		os.Remove(arq.Caminho)
		ev := NovoErroValidacao()
		ev.Add("arquivo", "Envie uma imagem (foto) ou PDF.")
		return nil, ev
	}
	foto := &models.ItemFoto{
		ItemID:          itemID,
		Nome:            arq.Nome,
		Tipo:            arq.Tipo,
		Caminho:         arq.Caminho,
		Tamanho:         arq.Tamanho,
		Legenda:         strings.TrimSpace(legenda),
		CadastradoPorID: usuarioID,
	}
	if err := s.repo.Criar(foto); err != nil {
		os.Remove(arq.Caminho)
		return nil, err
	}
	return s.repo.BuscarPorID(foto.ID)
}

// Listar devolve as fotos do item (ordem de inclusão).
func (s *ItemFotoService) Listar(itemID uint) ([]models.ItemFoto, error) {
	if _, err := s.itemRepo.BuscarPorID(itemID); err != nil {
		return nil, traduzErroRepo(err)
	}
	return s.repo.ListarPorItem(itemID)
}

// Buscar devolve uma foto garantindo que ela pertence ao item informado.
func (s *ItemFotoService) Buscar(itemID, fotoID uint) (*models.ItemFoto, error) {
	foto, err := s.repo.BuscarPorID(fotoID)
	if err != nil {
		return nil, traduzErroRepo(err)
	}
	if foto.ItemID != itemID {
		return nil, ErrNaoEncontrado
	}
	return foto, nil
}

// Excluir remove a foto (registro + arquivo em disco).
func (s *ItemFotoService) Excluir(itemID, fotoID uint) error {
	foto, err := s.Buscar(itemID, fotoID)
	if err != nil {
		return err
	}
	if err := s.repo.Remover(foto.ID); err != nil {
		return err
	}
	// Remove o arquivo; falha aqui não desfaz a exclusão lógica.
	if foto.Caminho != "" {
		_ = os.Remove(foto.Caminho)
	}
	return nil
}

// Assinatura devolve a assinatura HMAC do link da foto.
func (s *ItemFotoService) Assinatura(itemID, fotoID uint) string {
	return AssinaturaFotoItem(s.cfg.JWTSecret, itemID, fotoID)
}
