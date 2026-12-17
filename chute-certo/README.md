# Chute Certo

Use Node 24.5 ou superior, npm ci e npm start. Abra http://localhost:3000. O modo local usa PostgreSQL incorporado (PGlite) em data/ com uma única instância. Rode node test.js para testar com banco temporário.

Para o Neon, crie um projeto Free no Chrome e defina DATABASE_URL no ambiente privado do servidor com a conexão PostgreSQL do projeto e TLS. Reinicie o processo. O driver oficial do Neon usa HTTPS. As tabelas e a função play.sql são criadas no primeiro uso do servidor. O banco remoto começa vazio. Não publique o .env nem a pasta data.

O Neon permite suspender o processamento ocioso e atende ao caso de um jogo com tráfego intermitente. O Supabase também oferece PostgreSQL, mas autenticação e armazenamento de arquivos seriam dispensáveis aqui. Confira as cotas atuais de armazenamento, computação e transferência no painel. O histórico cresce a cada chute. Antes de abrir ao público, defina retenção para IPs e histórico e limite requisições na borda.

A conexão direta usa o IP do socket. Atrás de proxy, ajuste TRUST_PROXY para os IPs ou sub-redes dos proxies confiáveis que sanitizam X-Forwarded-For. Sem essa configuração todos podem compartilhar o IP do proxy. Teste com duas redes diferentes. O IP é armazenado em players e cada chute o referencia pela chave do jogador. IP dinâmico pode mudar a identidade.
