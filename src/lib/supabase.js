// src/lib/supabase.js
// Inicializa o cliente do Supabase para o frontend do Pap&ando.
//
// Como usar as chaves:
// 1. Copie o arquivo ".env.example" para ".env.local" (na raiz do projeto).
// 2. Preencha VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY com os valores do
//    seu projeto Supabase (Settings -> API).
// 3. Reinicie o Vite ("npm run dev") para que as variaveis sejam carregadas.
//
// Aviso de seguranca:
// - JAMAIS use a chave "service_role" no frontend ou no GitHub.
//   Ela tem privilegios de administrador e deve ficar apenas no backend.
// - A chave "anon" e segura para o frontend, desde que as politicas RLS
//   do banco estejam corretas (ver database/schema.sql).

import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Aviso amigavel quando ainda nao foi configurado.
// Nao quebra o app: enquanto as chaves nao existirem, "supabase" sera null.
if (!url || !anonKey) {
  // eslint-disable-next-line no-console
  console.warn(
    '[Pap&ando] Supabase nao configurado. Crie um arquivo .env.local com ' +
      'VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY para conectar ao backend.'
  );
}

export const isSupabaseConfigured = Boolean(url && anonKey);

export const supabase = isSupabaseConfigured
  ? createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        // O fluxo de recuperacao de senha usa link por email; nao lancar magic link.
        flowType: 'pkce',
      },
    })
  : null;
