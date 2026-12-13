# Setup — Notícias PT numa máquina nova

Guia passo-a-passo para pôr o projeto a funcionar do zero, em desenvolvimento ou em
produção. O [README](README.md) descreve a operação do dia-a-dia (cron, healthcheck,
rate limiting); este ficheiro cobre a instalação inicial.

## 1. Pré-requisitos

| Software | Versão | Notas |
|----------|--------|-------|
| Node.js | 20+ | compatível com Next 16 |
| PostgreSQL | 16 | local ou remoto; em produção corre na própria VPS |
| git | qualquer | |
| Docker | opcional | só para o caminho de deploy em container |

## 2. Clonar e instalar dependências

```bash
git clone https://github.com/Lozano-Miguel/noticias-pt.me.git
cd noticias-pt.me
npm install
```

## 3. Criar a base de dados

O esquema completo está versionado em [`schema.sql`](schema.sql) (gerado com
`pg_dump --schema-only`). Numa base de dados **nova**:

```bash
createdb db_noticias            # ou: psql -c "create database db_noticias;"
psql db_noticias -f schema.sql
```

Isto cria as cinco tabelas (`articles`, `editions`, `headline_archive`,
`newsletter_subscribers`, `summaries`) com os
índices e constraints certos. Não há dados de seed — o cron de feeds preenche `articles`
na primeira execução.

> **Base de dados antiga (anterior a julho de 2026)?** Antes de correr esta versão do
> código, aplica a migração do double opt-in e remove a função morta:
>
> ```sql
> alter table newsletter_subscribers add column if not exists confirmed_at timestamptz;
> update newsletter_subscribers set confirmed_at = subscribed_at where active = true;
> alter table newsletter_subscribers alter column active set default false;
> drop function if exists cleanup_old_articles();
> ```
>
> Sem a coluna `confirmed_at`, as rotas de subscrição/confirmação/envio falham todas.
>
> **Para o arquivo (dezembro de 2026):** antes de fazer deploy desta versão, cria as duas
> tabelas novas. `editions` guarda uma linha por edição da newsletter (e os números de
> cada dia); `headline_archive` guarda uma cópia curta de cada título quando a limpeza
> semanal o tira de `articles`.
>
> ```sql
> create table if not exists editions (
>   edition_date      date primary key,
>   summary_id        uuid not null references summaries(id) on delete cascade,
>   article_count     integer,
>   source_count      integer,
>   top_story         jsonb,
>   names             jsonb,
>   stats_computed_at timestamptz,
>   created_at        timestamptz default now()
> );
> create table if not exists headline_archive (
>   url          text primary key,
>   title        text not null,
>   source       text not null,
>   category     text,
>   published_at timestamptz,
>   created_at   timestamptz,
>   archived_at  timestamptz not null default now()
> );
> -- o fetch-feeds pergunta a cada 15 minutos quando começou o arquivo;
> -- sem este índice leria a tabela inteira de cada vez
> create index if not exists headline_archive_archived_at_idx on headline_archive (archived_at);
> ```
>
> Sem estas tabelas, o `/arquivo` fica vazio e a limpeza de `articles` falha (e fica
> registada no log do cron de feeds).

## 4. Variáveis de ambiente

```bash
cp .env.example .env.local
```

Preenche as cinco variáveis (descrição de cada uma na tabela do [README](README.md#arranque-local)):

```env
DATABASE_URL=postgresql://user:pass@127.0.0.1:5432/db_noticias
GROQ_API_KEY=...        # https://console.groq.com
RESEND_API_KEY=...      # https://resend.com
CRON_SECRET=...         # openssl rand -hex 32
UNSUBSCRIBE_SECRET=...  # openssl rand -hex 32
```

A app recusa arrancar sem `DATABASE_URL` — o erro diz exatamente que variável falta.

## 5. Verificar que tudo funciona

```bash
npx vitest run        # suite de testes (deve passar por inteiro)
npm run dev           # http://localhost:3000
curl -i http://localhost:3000/api/health   # 200 {"status":"ok"} = DB ligada
```

Para popular artigos localmente, dispara o ingest uma vez:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/fetch-feeds
```

## 6. Produção (VPS)

Dois caminhos — escolhe um:

**a) Node direto**

```bash
npm run build
npm start          # PORT=3000 por omissão; gere com systemd/pm2
```

**b) Docker** — ver a secção [Docker do README](README.md#docker); atenção que o build
precisa de uma base de dados acessível via `--build-arg DATABASE_URL=...` (a página
`/sobre` é pré-renderizada com uma query real).

Depois do processo estar no ar:

1. **Reverse proxy (nginx):** configura o virtual host e bloqueia `/api/fetch-feeds` e
   `/api/newsletter/send` ao localhost, com `proxy_read_timeout` alargado — configuração
   completa e justificação em [`docs/nginx-cron-lockdown.md`](docs/nginx-cron-lockdown.md).
2. **Crontab:** instala as duas linhas de cron (ingest 15/15 min, newsletter diária) —
   secção [Crontab do README](README.md#crontab).
3. **Monitorização:** aponta um uptime check a `GET /api/health`.

## 7. Checklist final

- [ ] `npx vitest run` passa
- [ ] `/api/health` responde 200
- [ ] Homepage mostra artigos após o primeiro `fetch-feeds`
- [ ] `curl https://<domínio>/api/fetch-feeds` de fora → 403/404 (bloqueio nginx ativo)
- [ ] Subscrição de teste: recebe email de confirmação, o link ativa, o unsubscribe pede confirmação
