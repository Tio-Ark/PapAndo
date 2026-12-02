# Pap&ando

Plataforma de descoberta, avaliacao e interacao em torno de estabelecimentos
locais (demonstracao academica em React + Vite, com integracao gradual ao
Supabase).

A interface continua funcionando em **modo demonstracao** enquanto o Supabase
nao e configurado, e passa a usar dados reais assim que voce preencher o
`.env.local`.

## Quick start

1. Instale Node.js 20 ou superior.
2. Instale as dependencias:
   ```bash
   npm install
   ```
3. (Opcional) Crie um arquivo `.env.local` na raiz do projeto com:
   ```
   VITE_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOiJI...
   ```
   Sem o `.env.local`, o app funciona em modo demonstracao.
4. Rode o servidor de desenvolvimento:
   ```bash
   npm run dev
   ```
5. Abra `http://localhost:5173/` no navegador.

## Stack

- React 18 + Vite
- Lucide React (icones)
- Supabase (Auth, Postgres, Storage) - integracao em progresso
- CSS puro em `src/styles.css`

## Estrutura

```
PapAndando/
├── database/
│   ├── schema.sql        # Estrutura PostgreSQL/Supabase
│   └── seed.sql          # Dados de demonstracao
├── public/
│   ├── icon.svg
│   └── manifest.json
├── src/
│   ├── App.jsx           # UI principal
│   ├── main.jsx          # Bootstrap React + AuthProvider
│   ├── styles.css        # Visual
│   ├── contexts/
│   │   └── AuthContext.jsx
│   ├── components/
│   │   ├── AuthScreen.jsx
│   │   ├── EstablishmentForm.jsx
│   │   └── ProductForm.jsx
│   └── lib/
│       ├── supabase.js   # Cliente Supabase
│       └── data.js       # Helpers de leitura/escrita
├── .env.example
├── .gitignore
├── netlify.toml
├── index.html
└── package.json
```

## Historico de fases

Cada fase foi entregue como um commit separado no `master`. A interface
continua funcionando em modo demonstracao enquanto o Supabase nao e
configurado.

### Fase 0 - Fundacao tecnica ✅
- Instala `@supabase/supabase-js` como dependencia.
- Cria `src/lib/supabase.js`: cliente unico lendo `import.meta.env`,
  com fallback amigavel quando o `.env.local` nao existe.
- Atualiza `.env.example` com instrucoes em portugues.
- `.gitignore` impede `node_modules/`, `dist/`, `.env` e `.env.local`
  de irem para o GitHub.

### Fase 1 - Autenticacao real ✅
- Cria `src/contexts/AuthContext.jsx` com sessao, perfil e funcoes
  `signIn`, `signUp`, `signOut` e `resetPassword`.
- Cria `src/components/AuthScreen.jsx`: modal com tres abas
  (Entrar, Cadastro, Esqueci a senha).
- Envolve o app com `<AuthProvider>` em `src/main.jsx`.
- `App.jsx` mostra o usuario real quando ha sessao e mantem o modo
  demo quando nao ha. Botoes Entrar/Sair substituem o seletor de papel.
- Recupera senha via link por e-mail (Supabase Auth).

### Fase 2 - Estabelecimentos reais ✅
- Cria `src/lib/data.js` com helpers `listApprovedEstablishments()` e
  `createEstablishment()`.
- Cria `src/components/EstablishmentForm.jsx`: modal de cadastro de
  negocio com nome, razao social, CNPJ, categoria, telefone, endereco,
  cidade e UF.
- `App.jsx` carrega os estabelecimentos reais (status='approved') do
  Supabase quando configurado, com fallback automatico para o demo.
- Banner "Quer cadastrar seu negocio?" aparece no Painel do proprietario
  para usuarios autenticados.
- Cadastros entram com `status='pending'`; a aprovacao depende de um
  administrador.

### Fase 3 - Produtos reais ✅
- Acrescenta em `src/lib/data.js` os helpers `listProductsByEstablishment()`,
  `createProduct()`, `updateProduct()`, `deleteProduct()` e
  `listMyOwnedEstablishments()`.
- Cria `src/components/ProductForm.jsx`: modal com nome, categoria,
  preco, preco promocional, estoque, descricao e flag de disponibilidade.
- `App.jsx` carrega produtos reais na pagina **Detalhes** quando o
  estabelecimento selecionado vem do banco.
- No **Painel do proprietario**, lista os estabelecimentos onde o
  usuario autenticado e dono (via tabela `establishment_owners`) e
  permite criar, editar e excluir produtos de cada um.
- Operacoes de create/update/delete respeitam o RLS: so funcionam
  para usuarios que ja estejam vinculados como dono do estabelecimento.
- Mantem toda a UI demo intacta como fallback quando o Supabase nao
  esta configurado ou o usuario ainda nao e dono de nenhum
  estabelecimento aprovado.

## Proximas fases (planejamento)

- **Fase 4 - Avaliacoes reais:** insert em `reviews` + `review_criteria`;
  bloqueio de duplicatas via UNIQUE; calculo de media.
- **Fase 5 - Feed real:** insert em `posts`, curtidas persistentes.
- **Fase 6 - Mensagens:** Supabase Realtime para conversas e mensagens.
- **Fase 7 - Administracao:** painel real de moderacao e auditoria.
- **Fase 8 - Notificacoes:** eventos reais por usuario.
- **Fase 9 - Storage:** upload de imagens (logo, capa de estabelecimento,
  fotos de produto e de publicacao).
- **Fase 10 - Polimento + deploy:** acessibilidade, otimizacao, deploy.

## Limitacoes conscientes

- Sem `.env.local`, dados sao ficticios (3 lugares, 4 produtos, 3 publicacoes).
- CNPJ ainda nao tem mascara/validacao de formato no frontend; so ha
  constraint de unicidade no banco.
- Upload de imagens e placeholder; a implementacao real vem na Fase 9.
- A vinculacao `establishment_owners` (dono <-> estabelecimento) e feita
  por um administrador depois da aprovacao; o frontend ainda nao cria
  essa ligacao automaticamente.
- A chave `service_role` NUNCA deve aparecer no frontend ou no GitHub.

## Build / Netlify

- Build command: `npm run build`
- Diretorio de publicacao: `dist`
- O `netlify.toml` ja traz fallback SPA para rotas do frontend.
