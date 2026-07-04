# Bloquear rotas de cron ao localhost (nginx)

## Porquê

`/api/fetch-feeds` e `/api/newsletter/send` já exigem `Authorization: Bearer <CRON_SECRET>`,
mas isso por si só não chega:

- O `CRON_SECRET` é um único valor estático — se algum dia vazar (log, captura de ecrã,
  histórico de shell), qualquer pessoa na internet pode chamar estas rotas.
- `/api/fetch-feeds` dispara sincronização de feeds e escreve na base de dados; um atacante
  a chamá-la em loop pode esgotar ligações à BD ou a quota do Groq/Resend.
- `/api/newsletter/send` envia email a todos os subscritores — chamar isto fora de hora ou
  repetidamente tem impacto real em utilizadores reais (30+ subscritores) e na reputação do
  domínio no Resend.

Como os cron jobs correm no crontab da própria VPS (`localhost:3000`), não há razão para
estas rotas estarem acessíveis publicamente. Bloqueá-las ao IP de loopback no reverse proxy
dá uma segunda camada de defesa independente do `CRON_SECRET` — mesmo que o segredo vaze,
um pedido vindo de fora da VPS nunca chega à aplicação.

## Como (nginx)

Assumindo que o site já corre atrás de nginx a fazer proxy para `http://127.0.0.1:3000`,
adicionar blocos `location` específicos para as duas rotas **antes** do `location /`
genérico (nginx usa o primeiro match de prefixo mais específico, mas é mais claro pôr as
rotas restritas primeiro no ficheiro):

```nginx
server {
    listen 443 ssl;
    server_name noticias-pt.me;

    # ... certificados SSL, etc. ...

    # Rotas de cron: só acessíveis a partir do próprio servidor.
    location /api/fetch-feeds {
        allow 127.0.0.1;
        allow ::1;
        deny all;

        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_read_timeout 300s;
    }

    location /api/newsletter/send {
        allow 127.0.0.1;
        allow ::1;
        deny all;

        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_read_timeout 120s;
    }

    # Resto da aplicação, sem restrição de IP.
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Notas:
- `deny all` faz o nginx responder `403 Forbidden` a qualquer IP que não seja loopback,
  antes mesmo de o pedido chegar ao Next.js.
- O crontab da própria VPS chama `http://localhost:3000/...` diretamente (não passa pelo
  nginx), por isso não é afetado por este bloqueio — o bloqueio é só para o tráfego que
  entra a partir da internet através do domínio público.
- `X-Real-IP` aqui é definido pelo próprio nginx a partir do `$remote_addr` (a ligação TCP
  real), nunca copiado de um cabeçalho recebido do cliente — isto é o que a tarefa 1.3 do
  rate limiter depende para não confiar num `X-Forwarded-For` forjável.
- `proxy_read_timeout` está aumentado nestas duas rotas porque o valor por omissão do nginx
  (60s) corta a ligação antes de uma sincronização de feeds lenta terminar — a app já não
  declara `maxDuration` (isso era um resquício da Vercel, que não corre um servidor Node de
  longa duração; aqui quem impõe o limite é o próprio proxy). `/api/fetch-feeds` recebe 300s
  de margem para o pior caso de todas as fontes lentas; `/api/newsletter/send` recebe 120s,
  que chega para os lotes de email do Resend.

## Testar

A partir de fora da VPS (por exemplo, do teu portátil):
```bash
curl -i -H "Authorization: Bearer <CRON_SECRET>" https://noticias-pt.me/api/fetch-feeds
# esperado: 403 Forbidden (bloqueado pelo nginx, nem chega à app)
```

A partir da própria VPS (via SSH):
```bash
curl -i -H "Authorization: Bearer <CRON_SECRET>" http://localhost:3000/api/fetch-feeds
# esperado: 200 OK
```

Depois de editar a configuração:
```bash
sudo nginx -t        # valida a sintaxe antes de recarregar
sudo systemctl reload nginx
```
