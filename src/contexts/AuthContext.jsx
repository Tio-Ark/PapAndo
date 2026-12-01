// src/contexts/AuthContext.jsx
// Sessao, perfil e funcoes de autenticacao do Pap&ando (Supabase Auth).
//
// - Quando o Supabase NAO esta configurado (sem .env.local), o conteudo
//   desse provider ainda funciona e o app nao quebra: signIn/signUp/etc
//   lancam um erro amigavel, e o painel segue no modo demonstracao.
// - Quando Supabase ESTA configurado, o provider monitora a sessao e
//   busca o perfil em public.profiles a cada mudanca de login.

import { createContext, useContext, useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase.js';

const AuthContext = createContext(null);

async function fetchProfile(userId) {
  if (!supabase || !userId) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (error) {
    // eslint-disable-next-line no-console
    console.error('[Pap&ando] Falha ao carregar perfil:', error);
    return null;
  }
  return data;
}

function friendlyError(err) {
  if (!err) return 'Ocorreu um erro desconhecido.';
  if (typeof err === 'string') return err;
  if (err.message) return err.message;
  return 'Ocorreu um erro desconhecido.';
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  // Carrega sessao inicial e escuta mudancas (login, logout, recuperacao de senha).
  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let active = true;
    (async () => {
      const { data: { session: s } } = await supabase.auth.getSession();
      if (!active) return;
      setSession(s);
      setProfile(s?.user ? await fetchProfile(s.user.id) : null);
      setLoading(false);
    })();

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, s) => {
      if (!active) return;
      setSession(s);
      setProfile(s?.user ? await fetchProfile(s.user.id) : null);
    });

    return () => {
      active = false;
      if (listener?.subscription) listener.subscription.unsubscribe();
    };
  }, []);

  async function signIn({ email, password }) {
    if (!supabase) throw new Error('Supabase nao configurado. Crie .env.local.');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(friendlyError(error));
    return true;
  }

  async function signUp({ email, password, username, fullName }) {
    if (!supabase) throw new Error('Supabase nao configurado. Crie .env.local.');
    if (!username || !fullName) {
      throw new Error('Preencha nome de usuario e nome completo.');
    }
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { username, full_name: fullName },
        emailRedirectTo: window.location.origin,
      },
    });
    if (error) throw new Error(friendlyError(error));
    return true;
  }

  async function signOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error(friendlyError(error));
  }

  async function resetPassword(email) {
    if (!supabase) throw new Error('Supabase nao configurado. Crie .env.local.');
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin,
    });
    if (error) throw new Error(friendlyError(error));
    return true;
  }

  const value = {
    supabase,
    isSupabaseConfigured,
    session,
    user: session?.user ?? null,
    profile,
    loading,
    signIn,
    signUp,
    signOut,
    resetPassword,
    refreshProfile: async () => {
      if (session?.user) setProfile(await fetchProfile(session.user.id));
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth precisa estar dentro de <AuthProvider>.');
  }
  return ctx;
}
