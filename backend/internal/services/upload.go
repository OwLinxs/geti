package services

import (
	"io"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
)

// ArquivoSalvo descreve um upload já persistido em disco.
type ArquivoSalvo struct {
	Nome    string // nome original (sanitizado)
	Tipo    string // tipo MIME detectado pelos bytes (confiável)
	Caminho string // caminho absoluto/relativo onde foi gravado
	Tamanho int64
}

// SalvarUpload valida e grava um arquivo enviado via multipart em `dir`, com
// nome aleatório. As regras são as mesmas dos anexos de mensagem: o tipo real é
// detectado pelos primeiros bytes (não confia no header do cliente), passa pela
// whitelist, e o tamanho é limitado a tamanhoMaxAnexo (10 MB). Em caso de tipo
// não permitido ou excesso de tamanho, devolve *ErroValidacao no campo "arquivo".
func SalvarUpload(dir string, fh *multipart.FileHeader) (*ArquivoSalvo, error) {
	src, err := fh.Open()
	if err != nil {
		return nil, err
	}
	defer src.Close()

	// Detecta o tipo REAL pelos primeiros bytes e aplica a whitelist.
	cabeca := make([]byte, 512)
	n, _ := io.ReadFull(src, cabeca)
	tipoReal := http.DetectContentType(cabeca[:n])
	if !tipoAnexoPermitido(tipoReal) {
		ev := NovoErroValidacao()
		ev.Add("arquivo", "Tipo de arquivo não permitido. Envie imagem, PDF ou texto.")
		return nil, ev
	}
	if _, err := src.Seek(0, io.SeekStart); err != nil {
		return nil, err
	}

	if err := os.MkdirAll(dir, 0o755); err != nil {
		return nil, err
	}
	nome, err := nomeAleatorio(filepath.Ext(fh.Filename))
	if err != nil {
		return nil, err
	}
	caminho := filepath.Join(dir, nome)

	dst, err := os.Create(caminho)
	if err != nil {
		return nil, err
	}
	defer dst.Close()

	// Copia com teto de segurança (um byte além do limite para detectar excesso).
	tam, err := io.Copy(dst, io.LimitReader(src, tamanhoMaxAnexo+1))
	if err != nil {
		os.Remove(caminho)
		return nil, err
	}
	if tam > tamanhoMaxAnexo {
		os.Remove(caminho)
		ev := NovoErroValidacao()
		ev.Add("arquivo", "Arquivo excede o limite de 10 MB.")
		return nil, ev
	}

	return &ArquivoSalvo{
		Nome:    filepath.Base(fh.Filename),
		Tipo:    tipoReal,
		Caminho: caminho,
		Tamanho: tam,
	}, nil
}
