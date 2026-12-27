# Crawty (MatchLar) 🏠

Plataforma web completa para capturar, catalogar, normalizar, monitorar e exibir imóveis de **66 imobiliárias ativas** em **Minas Gerais (São João del Rei e região)** e **São Paulo (São José dos Campos, Jacareí e Vale do Paraíba)**.

- 🌐 **Frontend (Vercel)**: [https://crawty-8dlt.vercel.app](https://crawty-8dlt.vercel.app)
- ⚙️ **Backend API (Google Cloud Run)**: [https://crawty-api-808358144730.us-central1.run.app](https://crawty-api-808358144730.us-central1.run.app)
- 🗄️ **Banco de Dados**: MongoDB Atlas

---

## ✨ Principais Funcionalidades

1. **Busca Centralizada e Monitoramento de Preços (`/`)**:
   - **Separação explícita entre MG e SP**: barra rápida de Estado (`Todos os Estados` | `Minas Gerais (MG)` | `São Paulo (SP)`) no topo da listagem e seletor de UF nos filtros. Ao selecionar um estado, somente cidades, bairros e imobiliárias pertencentes àquele estado são carregados.
   - **Filtros sob demanda**: alterações nos filtros ficam em rascunho local e são efetivadas ao clicar em **Aplicar Filtros** (evitando requisições desnecessárias, tanto no desktop quanto no celular).
   - **Cache de navegação**: filtros, página e posição de scroll são preservados na sessão (`sessionStorage`) ao abrir um imóvel e retornar à lista; fichas de imóveis abrem em nova guia.
   - Rastreamento automático de histórico de preços (`historico_precos`) com selo de **Oportunidade / Queda de Preço** para imóveis que tiveram redução de valor.
   - Normalização e deduplicação de fotos com limite de **até 10 fotos por imóvel** (`MAX_FOTOS_IMOVEL = 10`) e correção de URLs CDN.
   - Contabilização de cliques e geração de leads qualificados (`/leads/clique`) ao redirecionar o cliente para a imobiliária ou corretor.

2. **Modo Match — Descoberta Estilo "Tinder" (`/match`)**:
   - Definição prévia de **Preferências de Perfil** com seleção explícita de **Estado (`MG` / `SP` / `Todos`)** antes da Cidade (listando exclusivamente as cidades do estado selecionado), além de bairro, objetivo, tipo de imóvel, orçamento máximo, quartos, banheiros, vagas e ordenação.
   - **Fila contínua (prefetch automático)**: carrega automaticamente a próxima página da API antes de chegar ao fim do lote atual (sem ficar travado nos 24 primeiros imóveis).
   - **Preservação de progresso**: etapa, preferências, fila carregada e índice atual ficam salvos em sessão (`sessionStorage`).
   - Galeria rápida de fotos integrada ao card e suporte a atalhos de teclado (`←` para passar e `→` para dar Match).
   - **Persistência em Cookies (`crawty_matches`)**: imóveis marcados com *Match!* ficam salvos no navegador para consulta futura, com abertura de detalhes em nova guia.

3. **Portal B2B — Área do Corretor e Imobiliárias Parceiras (`/corretor/login` e `/corretor`)**:
   - Acesso fechado e exclusivo para corretores autônomos e imobiliárias credenciadas mediante contrato.
   - **Gestão Completa de Imóveis Próprios (CRUD)**: cadastro com múltiplas fotos, histórico de preços automático, pausa/reativação e contato direto no WhatsApp.
   - **Sistema de Impulsionamento & Destaque (Vitrine Premium)**: planos de 7, 15 ou 30 dias com selo dourado **"⭐ Destaque"** e prioridade na ordenação por relevância e no Modo Match.
   - **Painel de Métricas & Desempenho**: visão em tempo real de imóveis na carteira, ativos, pausados, impulsionados e cliques/leads gerados.
   - Edição de **Dados Comerciais e Contato Direto** (Nome, CRECI, WhatsApp, Telefone, E-mail e Site/Instagram).

4. **Inteligência de Mercado Exclusiva (`/estatisticas`)**:
   - Painel analítico **restrito a corretores autenticados** (protegido via Bearer Token na API).
   - Recorte geográfico por **Estado (`MG` / `SP` / `Todos`)** e por **Cidade** (filtrada pelo estado escolhido).
   - Indicadores em tempo real: valor médio do $\text{m}^2$ de venda e locação por bairro, ticket médio e mediana, taxa de absorção de estoque, distribuição por faixas de preço e *market share* por imobiliária.

5. **Monitoramento de Saúde dos Crawlers (`/monitoramento` e `GET /admin/saude-crawlers`)**:
   - Registro de telemetria de cada execução na collection `crawler_runs` (status `ok`, `alerta` por queda brusca ou `falha`, total capturado, ativos no banco, tempo e região).
   - Alertas automáticos no GitHub Actions: resumo da execução (**Job Summary**), criação/atualização/fechamento automático de **GitHub Issues** (`crawler-alert` e `crawler-alert-vale-paraiba`) e suporte opcional a `ALERT_WEBHOOK_URL` (Discord/Slack).

---

## 📋 Arquitetura do Sistema

```
Crawty/
├── .github/workflows/
│   ├── atualizar_imoveis.yml                # Workflow SJDR/MG (Seg/Qui 06:00 BRT)
│   └── atualizar_imoveis_vale_paraiba.yml   # Workflow Vale do Paraíba/SP (Ter/Sex 06:00 BRT)
├── backend/                     # API FastAPI, Segurança B2B e conexão com MongoDB
│   ├── api.py                   # Endpoints REST (/imoveis, /filtros, /estatisticas, /auth/*, /admin/saude-crawlers)
│   ├── auth.py                  # Hash PBKDF2-SHA256, Tokens HMAC-SHA256 e proteção de rotas
│   ├── corretor_service.py      # Regras de negócio da carteira e impulsionamento B2B
│   ├── database.py              # Inicialização e índices do MongoDB (imoveis, cliques, corretores, crawler_runs)
│   ├── foto_utils.py            # Normalização de URLs de fotos (S3 → BunnyCDN) e links (ex.: Terra dos Imóveis)
│   ├── models.py                # Schemas e validação com Pydantic
│   └── normalizer.py            # Padronização de estado (UF), cidade, bairro, tipo, subtipo e limite de fotos
├── crawlers/                    # Módulos de captura das 66 imobiliárias ativas
│   ├── base_homeclix.py         # Base Homeclix (API REST) — SJDR/MG
│   ├── base_gestao.py           # Base Gestão — SJDR/MG
│   ├── base_kenlo.py / kenlo_vale.py         # Kenlo / inGaia (16 fontes JSON) — SP
│   ├── base_arbo.py / arbo_vale.py           # Arbo / Superlógica (2 fontes) — SP
│   ├── grupo_kaza.py                         # Grupo Kaza (__NEXT_DATA__ / _next/data) — SP
│   ├── base_union.py / union_vale.py         # Union / USO / Univen (7 fontes) — SP
│   ├── base_imobibrasil.py / imobibrasil_vale.py  # ImobiBrasil (4 fontes individuais) — SP
│   ├── vista_vale.py                         # Vista / Loft CRM RSC (Amagai, Ademir) — SP
│   ├── base_code49.py / code49_vale.py       # Code49 (5 fontes) — SP
│   ├── riccio_independence.py                # Next.js RSC (Riccio, Independence) — SP
│   ├── polen.py                              # VivaListo (Pólen Imobiliária) — SP
│   ├── tecimob_vale.py                       # Tecimob / Apresenta.me (Gil Imob, Lisura, Duabelas) — SP
│   └── ...                                   # Crawlers individuais de SJDR/MG
├── dados_imoveis/               # Saída JSON individual e relatórios de execução (ignorado no Git)
├── frontend/                    # Interface Web (React + Vite + Tailwind CSS)
│   └── src/
│       ├── components/          # Header, Filtros, ImovelCard, modais do corretor
│       ├── pages/               # Home, DetalhesImovel, ModoMatch, LoginCorretor, PainelCorretor, Estatisticas, Monitoramento
│       ├── services/api.js      # Cliente HTTP da API REST
│       └── utils/               # estados.js (MG/SP), cookiesMatch.js, authCorretor.js, imagem.js
├── Dockerfile                   # Containerização do Backend para Cloud Run
├── credentials.env              # Credenciais locais do MongoDB (não versionado)
├── main.py                      # Execução concorrente dos crawlers com --regiao e --workers
├── loader_mongo.py              # Carga seletiva/lote, normalização da base e telemetria no MongoDB
└── gerenciar_corretores.py      # CLI administrativa para criar e gerenciar contas de corretores
```

---

## 🗺️ Cobertura de Fontes e Automação (GitHub Actions)

Os crawlers são executados em **dois workflows separados em dias alternados** (sem filtro por cidade, preservando todos os imóveis retornados por cada imobiliária e limitando a 10 fotos por imóvel):

| Região | Flag CLI | Fontes Ativas | Workflow | Agenda (BRT) | Timeout | Label de Alerta |
| :--- | :--- | :---: | :--- | :--- | :---: | :--- |
| **MG — SJDR e Região** | `--regiao sjdr` | **23** | [atualizar_imoveis.yml](file:///c:/UFSJ/Crawty/.github/workflows/atualizar_imoveis.yml) | Segundas e Quintas, 06:00 | 30 min | `crawler-alert` |
| **SP — Vale do Paraíba** | `--regiao vale_paraiba` | **43** | [atualizar_imoveis_vale_paraiba.yml](file:///c:/UFSJ/Crawty/.github/workflows/atualizar_imoveis_vale_paraiba.yml) | Terças e Sextas, 06:00 | 75 min | `crawler-alert-vale-paraiba` |

- **Vale do Paraíba (SP — 43 fontes em 3 fases):**
  - **Fase 1 (19 fontes):** 16 Kenlo/inGaia + 2 Arbo/Superlógica (`Pirâmide`, `Embaixatriz`) + `Grupo Kaza`.
  - **Fase 2 (13 fontes):** 7 Union/USO + 4 ImobiBrasil individuais + 2 Vista/Loft (`Amagai`, `Ademir`).
  - **Fase 3 (11 fontes):** 5 Code49 + 2 Next.js RSC (`Riccio`, `Independence`) + `Pólen Imobiliária` + 3 Tecimob (`Gil Imob`, `Lisura`, `Duabelas`).
- **Estratégia de deduplicação:** prioriza **imobiliárias individuais** em vez de portais associativos (`Rede São José` / `Rede Oito`), garantindo maior volume de anúncios e atribuição direta do lead.
- **Fontes desativadas/fora do escopo:** `Marcelo Corretor` (domínio expirado/estacionado), `Casa Mineira` (bloqueio HTTP 403 no CI) e fontes bloqueadas por WAF/Cloudflare sem API pública oficial.

---

## 🔀 Fluxo de Branches (Git)

- **`dev`**: branch principal de desenvolvimento e integração contínua de novas funcionalidades e correções.
- **`main`**: branch estável de produção (conectada ao deploy automático da **Vercel**). Alterações entram na `main` exclusivamente via **Pull Request** a partir de `dev`.

---

## 🔐 Gestão de Contas de Corretores (`gerenciar_corretores.py`)

O acesso à **Área do Corretor** (`/corretor`) e ao painel de **Inteligência de Mercado** (`/estatisticas`) não possui auto-cadastro público: as contas são criadas e gerenciadas pela administração da plataforma através do utilitário de linha de comando [`gerenciar_corretores.py`](file:///c:/UFSJ/Crawty/gerenciar_corretores.py).

### 1. Criar um novo corretor ou imobiliária parceira (`criar`)
```bash
python gerenciar_corretores.py criar \
  --usuario "joao.corretor" \
  --senha "SenhaSegura123" \
  --nome "João Silva" \
  --imobiliaria "João Silva Consultoria Imobiliária" \
  --creci "MG-54321" \
  --whatsapp "(32) 99999-8888" \
  --telefone "(32) 3371-0000" \
  --email "contato@joaosilvaimoveis.com.br" \
  --site "https://instagram.com/joaosilvaimoveis" \
  --role corretor
```

**Parâmetros disponíveis no comando `criar`:**
| Parâmetro | Obrigatório | Descrição |
| :--- | :---: | :--- |
| `--usuario` | **Sim** | Login único do parceiro (convertido automaticamente para minúsculas). |
| `--senha` | **Sim** | Senha inicial de acesso (armazenada com hash `PBKDF2-HMAC-SHA256`). |
| `--nome` | **Sim** | Nome completo do corretor ou responsável pela conta. |
| `--imobiliaria` | Não | Nome comercial da imobiliária ou marca do corretor autônomo (se omitido, usa `--nome`). |
| `--creci` | Não | Número do registro CRECI (ex.: `MG-12345`). |
| `--whatsapp` | Não | Número de WhatsApp para recebimento direto de leads. |
| `--telefone` | Não | Telefone fixo ou secundário. |
| `--email` | Não | E-mail comercial de contato. |
| `--site` | Não | Link externo para site ou perfil de rede social. |
| `--role` | Não | Perfil da conta: `corretor` (padrão) ou `admin`. |

### 2. Listar todos os corretores cadastrados (`listar`)
```bash
python gerenciar_corretores.py listar
```

### 3. Redefinir a senha de um corretor (`alterar-senha`)
```bash
python gerenciar_corretores.py alterar-senha --usuario "joao.corretor" --senha "NovaSenha456"
```

### 4. Suspender ou reativar o acesso de um corretor (`status`)
```bash
# Suspender acesso (bloqueia login e invalida o token atual imediatamente)
python gerenciar_corretores.py status --usuario "joao.corretor" --ativo false

# Reativar acesso
python gerenciar_corretores.py status --usuario "joao.corretor" --ativo true
```

---

## ☁️ Deploy do Backend no Google Cloud Run

O backend é executado no **Google Cloud Run** como o serviço `crawty-api` (na região `us-central1`).

### Caso 1: Apenas atualizar credenciais ou variáveis de ambiente (Sem rebuild)

#### Opção A: Pelo Console Web (Recomendado)
1. Acesse o [Google Cloud Console - Cloud Run](https://console.cloud.google.com/run).
2. Selecione o serviço **`crawty-api`** (região `us-central1`).
3. Clique em **Editar e implantar nova revisão** (*Edit & Deploy New Revision*).
4. Na aba **Contêiner(es)** ➔ **Variáveis e segredos** (*Variables & Secrets*):
   - Atualize `MONGODB_URL` com a connection string do MongoDB Atlas.
   - Verifique `DB_NAME` (padrão: `imobiliaria_db`).
5. Clique em **Implantar** (*Deploy*).

#### Opção B: Pelo Terminal via `gcloud`
```bash
gcloud auth login
gcloud run services update crawty-api \
  --region us-central1 \
  --update-env-vars "MONGODB_URL=mongodb+srv://<USER>:<PASS>@crawfy.tcfndp8.mongodb.net/?retryWrites=true&w=majority&appName=Crawfy,DB_NAME=imobiliaria_db"
```

### Caso 2: Atualizar o código da API (Novo Build e Deploy)

Sempre que fizer alterações na pasta `backend/` ou no `requirements.txt`:

```bash
gcloud auth login
gcloud config set project <SEU_PROJECT_ID>
gcloud run deploy crawty-api \
  --source . \
  --region us-central1 \
  --allow-unauthenticated
```

*(Opcional com Docker local)*:
```bash
docker build -t gcr.io/<SEU_PROJECT_ID>/crawty-api:latest .
docker push gcr.io/<SEU_PROJECT_ID>/crawty-api:latest
gcloud run deploy crawty-api --image gcr.io/<SEU_PROJECT_ID>/crawty-api:latest --region us-central1
```

> **Pós-deploy (recomendado após atualizar o normalizador):** execute `python loader_mongo.py --normalizar` para preencher o campo `estado` (`MG`/`SP`), aplicar o limite de 10 fotos e padronizar bairros/subtipos em documentos antigos no MongoDB.

---

## 🕷️ Como Rodar os Crawlers e Carregar no MongoDB

### 1. Configurar credenciais locais
Crie ou edite o arquivo `credentials.env` na raiz:
```env
MONGODB_URL=mongodb+srv://<USER>:<SENHA>@crawfy.tcfndp8.mongodb.net/?retryWrites=true&w=majority&appName=Crawfy
DB_NAME=imobiliaria_db
```

### 2. Executar a Captura de Imóveis
```bash
# Todas as regiões (MG + SP)
python main.py

# Apenas São João del Rei e região (MG — 23 fontes)
python main.py --regiao sjdr

# Apenas Vale do Paraíba (SP — 43 fontes)
python main.py --regiao vale_paraiba

# Ajustando o número de threads simultâneas
python main.py --regiao vale_paraiba --workers 6
```
- Gera arquivos `.json` individuais por imobiliária em `dados_imoveis/` e o relatório técnico `_relatorio_execucao.json`.

### 3. Enviar Dados e Normalizar no MongoDB (`loader_mongo.py`)
```bash
# Modo interativo (menu numérico com resumo do banco)
python loader_mongo.py

# Enviar apenas uma imobiliária
python loader_mongo.py zanfer

# Enviar arquivo específico
python loader_mongo.py dados_imoveis/imoveis_zanfer.json

# Enviar todos os arquivos e normalizar a base inteira
python loader_mongo.py --todos --normalizar

# Apenas normalizar documentos já existentes no MongoDB (preenche UF/MG/SP, fotos <= 10, bairros e subtipos)
python loader_mongo.py --normalizar

# Desativar (marcar como inativos/histórico) todos os anúncios de uma imobiliária
python loader_mongo.py --desativar "Nome da Imobiliária"
```

---

## 🏛️ Gestão de Histórico e Imóveis Descontinuados (Auditoria)

O sistema segue uma política rigorosa de **preservação histórica de dados**:

1. **Nunca Deletar**: imóveis que deixam de ser listados pelas imobiliárias **nunca são excluídos** do MongoDB.
2. **Ciclo de Vida Automático**:
   - Cada imóvel presente na captura é mantido como ativo (`ativo = True`, `descontinuado_em = None`, `last_updated = agora`).
   - Imóveis daquela **mesma imobiliária** ausentes na captura mais recente são marcados como descontinuados (`ativo = False`, `descontinuado_em = agora`).
   - Caso retornem ao ar futuramente, são reativados automaticamente.
3. **Exibição no Frontend**:
   - A vitrine consome imóveis ativos (`/imoveis?status=ativos`), com opção de auditar descontinuados/todos nos filtros.
   - Links diretos para imóveis descontinuados exibem aviso amigável na página de detalhes.
4. **Auditoria via API**:
   - `/imoveis?status=ativos` (padrão do site)
   - `/imoveis?status=descontinuados` (apenas histórico)
   - `/imoveis?status=todos` (base completa)
   - `/imoveis?estado=MG` ou `/imoveis?estado=SP` (filtro explícito por estado)

---

## 💻 Frontend (Vercel)

Para rodar o frontend localmente em modo desenvolvimento:
```bash
cd frontend
npm install
npm run dev
```

Para gerar o build de produção:
```bash
cd frontend
npm run build
```
O deploy para produção é acionado automaticamente a cada merge/push na branch **`main`** conectada à **Vercel**.

---

## 📝 Licença
Este projeto está sob licença MIT.
