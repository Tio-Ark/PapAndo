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

// =====================================================================
// PRODUTOS
// =====================================================================

// Lista os produtos de um estabelecimento.
// Visibilidade segue o RLS: clientes veem apenas produtos de
// estabelecimentos aprovados; donos veem os proprios (de qualquer status).
// Sem Supabase configurado, devolve source='demo'.
export async function listProductsByEstablishment(establishmentId) {
  if (!isSupabaseConfigured || !supabase || !establishmentId) {
    return { source: 'demo', data: null, error: null };
  }
  const { data, error } = await supabase
    .from('products')
    .select(
      'id, establishment_id, name, description, category,' +
        ' price, promotional_price, stock, available, created_at'
    )
    .eq('establishment_id', establishmentId)
    .order('created_at', { ascending: false });
  return { source: 'supabase', data: data || [], error: error || null };
}

// Cria um produto. So funciona para usuarios que sejam donos do
// estabelecimento (RLS 'owner manages products').
export async function createProduct(payload) {
  if (!isSupabaseConfigured || !supabase) {
    return { data: null, error: new Error('Supabase nao configurado.') };
  }
  if (!payload || !payload.establishment_id) {
    return { data: null, error: new Error('Estabelecimento obrigatorio.') };
  }
  if (
    !payload.name ||
    payload.name.trim() === '' ||
    payload.price === '' ||
    payload.price === null ||
    payload.price === undefined
  ) {
    return { data: null, error: new Error('Nome e preco sao obrigatorios.') };
  }
  const { data, error } = await supabase
    .from('products')
    .insert({
      establishment_id: payload.establishment_id,
      name: payload.name.trim(),
      description: (payload.description || '').trim() || null,
      category: (payload.category || '').trim() || null,
      price: Number(payload.price),
      promotional_price:
        payload.promotional_price !== '' &&
        payload.promotional_price !== null &&
        payload.promotional_price !== undefined
          ? Number(payload.promotional_price)
          : null,
      stock:
        payload.stock !== '' && payload.stock !== null && payload.stock !== undefined
          ? Number(payload.stock)
          : null,
      available: payload.available !== false,
    })
    .select()
    .single();
  return { data, error };
}

// Atualiza um produto existente (so o dono do estabelecimento, via RLS).
export async function updateProduct(id, payload) {
  if (!isSupabaseConfigured || !supabase) {
    return { data: null, error: new Error('Supabase nao configurado.') };
  }
  const update = {};
  if (payload.name !== undefined) update.name = payload.name.trim();
  if (payload.description !== undefined) {
    update.description = (payload.description || '').trim() || null;
  }
  if (payload.category !== undefined) {
    update.category = (payload.category || '').trim() || null;
  }
  if (payload.price !== undefined) update.price = Number(payload.price);
  if (payload.promotional_price !== undefined) {
    update.promotional_price =
      payload.promotional_price !== '' &&
      payload.promotional_price !== null &&
      payload.promotional_price !== undefined
        ? Number(payload.promotional_price)
        : null;
  }
  if (payload.stock !== undefined) {
    update.stock =
      payload.stock !== '' && payload.stock !== null && payload.stock !== undefined
        ? Number(payload.stock)
        : null;
  }
  if (payload.available !== undefined) update.available = payload.available !== false;
  const { data, error } = await supabase
    .from('products')
    .update(update)
    .eq('id', id)
    .select()
    .single();
  return { data, error };
}

// Exclui um produto. RLS garante que so o dono consegue.
export async function deleteProduct(id) {
  if (!isSupabaseConfigured || !supabase) {
    return { data: null, error: new Error('Supabase nao configurado.') };
  }
  const { data, error } = await supabase
    .from('products')
    .delete()
    .eq('id', id)
    .select()
    .single();
  return { data, error };
}

// Lista os estabelecimentos onde o usuario autenticado e dono.
// Usa a policy RLS 'owners see own establishments'.
// Sem Supabase configurado, devolve array vazio.
export async function listMyOwnedEstablishments() {
  if (!isSupabaseConfigured || !supabase) {
    return { data: [], error: null };
  }
  const { data, error } = await supabase
    .from('establishment_owners')
    .select(
      'establishment_id, establishments(id, name, legal_name, description,' +
        ' cover_url, logo_url, phone, address, city, state, category,' +
        ' status, opening_hours, created_at)'
    );
  if (error) return { data: [], error };
  // data vem como [{ establishment_id, establishments: { ... } }, ...]
  // Normalizamos para [{ ...estabelecimento }].
  const establishments = (data || [])
    .map((row) => row.establishments)
    .filter(Boolean);
  return { data: establishments, error: null };
}
