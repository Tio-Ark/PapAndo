// src/lib/data.js
// Helpers de leitura e gravacao no Supabase para dados do Pap&ando.
// Apenas para uso em frontend. A chave "service_role" NUNCA deve aparecer aqui.
//
// Cada funcao devolve um objeto { data, error } ou { source, data, error },
// para que a UI possa decidir se mostra dados reais ou o modo demonstracao.

import { supabase, isSupabaseConfigured } from './supabase.js';

// Lista publicamente os estabelecimentos aprovados.
// Quaisquer outras situacoes (pending, suspended etc.) NAO aparecem aqui.
// Se o Supabase nao estiver configurado, devolve source='demo' para a UI
// cair no modo demonstracao.
export async function listApprovedEstablishments() {
  if (!isSupabaseConfigured || !supabase) {
    return { source: 'demo', data: null, error: null };
  }
  const { data, error } = await supabase
    .from('establishments')
    .select(
      'id, name, legal_name, cnpj, description, logo_url, cover_url,' +
        ' phone, address, city, state, category, status,' +
        ' opening_hours, created_at'
    )
    .eq('status', 'approved')
    .order('name');
  return { source: 'supabase', data: data || [], error: error || null };
}

// Cria um estabelecimento em situacao 'pending'. O RLS permite que qualquer
// usuario autenticado faca esse INSERT. A aprovacao depende de um admin depois.
// Sem auth -> erro explicando que precisa estar logado.
export async function createEstablishment(payload) {
  if (!isSupabaseConfigured || !supabase) {
    return { data: null, error: new Error('Supabase nao configurado.') };
  }
  if (!payload || !payload.name || !payload.city || !payload.state) {
    return { data: null, error: new Error('Nome, cidade e UF sao obrigatorios.') };
  }
  const { data, error } = await supabase
    .from('establishments')
    .insert({
      name: payload.name.trim(),
      legal_name: (payload.legal_name || '').trim() || null,
      cnpj: (payload.cnpj || '').trim() || null,
      description: (payload.description || '').trim() || null,
      phone: (payload.phone || '').trim() || null,
      address: (payload.address || '').trim() || null,
      city: payload.city.trim(),
      state: payload.state.trim().toUpperCase().slice(0, 2),
      category: payload.category,
      // status padrao 'pending' (definido na tabela)
      // opening_hours padrao '{}'
    })
    .select()
    .single();
  return { data, error };
}
