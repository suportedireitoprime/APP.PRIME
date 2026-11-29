# Padrão Oficial — Animações de Questões OAB (Google Drive & Cloudflare R2)

Este documento define a estrutura padrão para organizar novas animações de questões por **Área do Direito → Tema → Questão**, separando código, narração, sons ambientes/SFX e metadados.

---

## 1. Estrutura de Pastas no Google Drive

```text
Animações 27 do 11 - OAB/
├── 00 - PADRÃO E GUIA/
│   └── PADRAO_ESTRUTURA.md
└── {Área do Direito}/                      # ex.: Direito Constitucional
    └── {Tema}/                             # ex.: Controle de Constitucionalidade (ADI)
        └── {Nome da Questão}/              # ex.: OAB XLVI Q13 - ADI - A Lei que Voltou Igual
            ├── 01 - Codigo/
            │   └── index.html              # HTML da animação (sem base64, apontando para URLs do R2)
            ├── 02 - Sons/
            │   ├── narracao/               # Vozes: enunciado.mp3, fase1.mp3, revisao.mp3, feedback-a..d.mp3
            │   └── ambiente/               # Fundos e efeitos: amb-*.mp3, click.mp3, whoosh.mp3, musica-show.mp3
            ├── 03 - Metadados/
            │   └── questao.json            # Metadados estruturados da questão e URLs do R2
            └── 04 - Capa/                  # (Opcional) capa.webp e capa-thumb.webp
```

---

## 2. Estrutura de Chaves no Cloudflare R2 (`estudos-juridicos-midias`)

Base pública: `https://pub-571d075cadcb4d2196a6545456271ce4.r2.dev`

- **Código HTML:** `animacoes-questoes/{area-slug}/{tema-slug}/{questao-slug}/index.html`
- **Narração:** `animacoes-questoes/{area-slug}/{tema-slug}/{questao-slug}/sons/narracao/{arquivo}.mp3`
- **Ambiente / SFX:** `animacoes-questoes/{area-slug}/{tema-slug}/{questao-slug}/sons/ambiente/{arquivo}.mp3`
- **Metadados:** `animacoes-questoes/{area-slug}/{tema-slug}/{questao-slug}/questao.json`
- **Manifesto global:** `animacoes-questoes/manifest.json`

---

## 3. Formato do `questao.json`

```json
{
  "slug": "oab-xlvi-q13-adi-a-lei-que-voltou-igual",
  "titulo": "OAB XLVI Q13 - ADI - A Lei que Voltou Igual",
  "area": "Direito Constitucional",
  "tema": "Controle de Constitucionalidade (ADI)",
  "exame": "OAB XLVI Q13",
  "gabarito": "B",
  "enunciado": "...",
  "alternativas": [
    { "letra": "A", "texto": "..." },
    { "letra": "B", "texto": "..." }
  ],
  "r2": {
    "htmlUrl": "https://pub-571d075cadcb4d2196a6545456271ce4.r2.dev/animacoes-questoes/.../index.html",
    "narracao": ["..."],
    "ambiente": ["..."]
  }
}
```

---

## 4. Como Subir Novas Questões no Futuro

1. Crie a pasta da questão dentro de `{Área do Direito}/{Tema}/{Nome da Questão}/`.
2. Coloque o `index.html` em `01 - Codigo/`, as narrações em `02 - Sons/narracao/` e os áudios ambientes/SFX em `02 - Sons/ambiente/` (ou coloque o HTML bruto na pasta raiz e rode `node scripts/process-animacoes-questoes-r2.cjs`).
3. O script sincroniza automaticamente para o R2 e atualiza `animacoes-questoes/manifest.json`.
