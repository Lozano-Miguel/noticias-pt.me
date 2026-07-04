# Notícias PT
Agregador de notícias portuguesas: feeds RSS, pesquisa, categorias, resumo do dia e chat com contexto das últimas manchetes. Site em produção: [noticias-pt.me](https://noticias-pt.me).

## Stack
Next.js (App Router), React, Tailwind CSS, PostgreSQL (`postgres` driver), Groq (resumos/chat), Resend (newsletter), `rss-parser`.

## Requisitos
- Node.js (versão compatível com Next 16)
- Base de dados PostgreSQL

> **Instalação do zero numa máquina nova?** Segue o guia passo-a-passo em
> [`SETUP.md`](SETUP.md) — inclui a criação da base de dados a partir de
> [`schema.sql`](schema.sql), a migração para bases de dados antigas e o checklist de
> deploy em produção.

## Arranque local
```bash
git clone https://github.com/Lozano-Miguel/noticias-pt.me.git
cd noticias-pt.me
npm install
```

Criar a base de dados a partir do esquema versionado:
```bash
createdb db_noticias
psql db_noticias -f schema.sql
```

Criar `.env.local` na raiz:
```env
DATABASE_URL=postgresql://...
GROQ_API_KEY=...
RESEND_API_KEY=...
CRON_SECRET=...
UNSUBSCRIBE_SECRET=...
```

| Variável | Descrição |
|----------|-----------|
| `DATABASE_URL` | String de ligação PostgreSQL. Obrigatória — a app recusa arrancar sem ela. |
| `GROQ_API_KEY` | Chave da API Groq, usada no resumo do dia e no chat. |
| `RESEND_API_KEY` | Chave da API Resend, usada para enviar a newsletter. |
| `CRON_SECRET` | Segredo estático que autentica `/api/fetch-feeds` e `/api/newsletter/send` (ver secção de cron abaixo). |
| `UNSUBSCRIBE_SECRET` | Assina (HMAC-SHA256) os links de confirmação de subscrição e de cancelamento enviados por email, para que um pedido `GET` só produza efeito com uma assinatura válida — isto evita que scanners de email que pré-carregam links cancelem subscrições ou as reative sem o utilizador clicar em nada. |

Gerar um valor seguro para `CRON_SECRET` e `UNSUBSCRIBE_SECRET`:
```bash
openssl rand -hex 32
```

```bash
npm run dev
```

## Produção

O projeto corre como aplicação Node (`npm run build` + `npm start`, ou o [Docker](#docker)
descrito abaixo) atrás de um reverse proxy (nginx) num servidor Linux (VPS). A base de
dados é PostgreSQL gerida no próprio servidor.

Como tudo corre na mesma máquina, as tarefas periódicas são feitas com o **crontab do
próprio servidor** a chamar `http://localhost:3000/...` diretamente (não através do
domínio público) — ver detalhes de autenticação e bloqueio de rede abaixo.

### Crontab

```bash
crontab -e
```

```cron
# Atualizar feeds e ingerir artigos, a cada 15 minutos
*/15 * * * * curl -fsS -H "Authorization: Bearer <CRON_SECRET>" http://localhost:3000/api/fetch-feeds >> /var/log/noticias-pt/fetch-feeds.log 2>&1

# Enviar o resumo diário aos subscritores, uma vez por dia às 8h
0 8 * * * curl -fsS -H "Authorization: Bearer <CRON_SECRET>" http://localhost:3000/api/newsletter/send >> /var/log/noticias-pt/newsletter-send.log 2>&1
```

Notas:
- `curl -f` faz o comando falhar (código de saída != 0) em respostas HTTP de erro, para que
  falhas apareçam nos logs do cron/systemd em vez de passarem despercebidas.
- Cria a pasta de logs antes de ativar o cron: `sudo mkdir -p /var/log/noticias-pt`.
- Subscrições dos utilizadores continuam a passar pela rota pública `POST
  /api/newsletter/subscribe` (tabela `newsletter_subscribers`) — só as duas rotas acima são
  invocadas pelo cron.

### Autenticação e bloqueio de rede das rotas de cron

As rotas `/api/fetch-feeds` e `/api/newsletter/send` requerem um cabeçalho de autorização:

```
Authorization: Bearer <CRON_SECRET>
```

Rotas sem este cabeçalho retornam `401 Unauthorized`.

Como segunda camada de defesa (o `CRON_SECRET` é um valor estático que pode vazar), estas
duas rotas devem também estar bloqueadas ao localhost no reverse proxy — só o crontab da
própria VPS as pode chamar; pedidos vindos de fora nunca chegam à aplicação. Ver
[`docs/nginx-cron-lockdown.md`](docs/nginx-cron-lockdown.md) para a configuração nginx
completa e o porquê, incluindo `proxy_read_timeout` alargado nas duas rotas — o valor por
omissão do nginx (60s) corta a ligação a meio de uma sincronização de feeds lenta.

### Healthcheck

`GET /api/health` corre `select 1` contra a base de dados e responde `200 {"status":"ok"}`
ou `503 {"status":"error"}`. Usa-o para monitorização externa (uptime checks) e como
`HEALTHCHECK` de containers (já configurado no [`Dockerfile`](Dockerfile)):

```bash
curl -i http://localhost:3000/api/health
```

### Rate limiting

As rotas de IA têm limite por IP para proteger a quota da API:

| Rota | Limite |
|------|--------|
| `POST /api/chat` | 5 pedidos / minuto |
| `GET /api/summarize` | 10 pedidos / hora |

Pedidos acima do limite retornam `429 Too Many Requests`.

## Docker

Imagem multi-stage (deps → build → runner) usando o `output: "standalone"` do Next,
a correr como utilizador não-root, com um `HEALTHCHECK` contra `/api/health`.

A página `/sobre` é pré-renderizada estaticamente e consulta o Postgres para mostrar o
número de subscritores em tempo real, por isso o próprio build precisa de uma base de
dados **acessível** — uma connection string qualquer não chega. Faz o build com
`--build-arg` a apontar para uma base de dados real (dev ou produção), e `--network=host`
se essa base de dados estiver em `localhost`:

```bash
docker build --network=host \
  --build-arg DATABASE_URL="postgresql://user:pass@127.0.0.1:5432/db" \
  --build-arg RESEND_API_KEY="re_..." \
  -t noticias-pt .
```

Corre o container com as variáveis de ambiente reais via `--env-file`:

```bash
docker run -d --name noticias-pt --network=host --env-file .env.local -e PORT=3000 noticias-pt
```

## Scripts
| Comando        | Descrição        |
|----------------|------------------|
| `npm run dev`  | Servidor de desenvolvimento |
| `npm run build`| Build de produção |
| `npm start`    | Servidor de produção |
| `npm run lint` | ESLint           |

## Licença
MIT