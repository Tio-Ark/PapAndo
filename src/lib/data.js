// src/lib/data.js
// Helpers de leitura e gravacao no Supabase para dados do Pap&ando.
// Apenas para uso em frontend. A chave "service_role" NUNCA deve aparecer aqui.

import { supabase, isSupabaseConfigured } from './supabase.js';

// Lista publicamente os estabelecimentos aprovados.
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

// Cria um estabelecimento em situacao 'pending'.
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
    })
    .select()
    .single();
  return { data, error };
}

// =====================================================================
// PRODUTOS
// =====================================================================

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

export async function updateProduct(id, payload) {
  if (!isSupabaseConfigured || !supabase) {
    return { data: null, error: new Error('Supabase nao configurado.') };
  }
  const update = {};
  if (payload.name !== undefined) update.name = payload.name.trim();
  if (payload.description !== undefined) update.description = (payload.description || '').trim() || null;
  if (payload.category !== undefined) update.category = (payload.category || '').trim() || null;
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
  return { data: (data || []).map((row) => row.establishments).filter(Boolean), error: null };
}

// =====================================================================
// AVALIACOES (reviews)
// =====================================================================

export async function listReviewsByEstablishment(establishmentId) {
  if (!isSupabaseConfigured || !supabase || !establishmentId) {
    return { source: 'demo', data: [], error: null };
  }
  const { data, error } = await supabase
    .from('reviews')
    .select(
      'id, establishment_id, author_id, anonymous, body, created_at, updated_at,' +
        ' review_criteria(criterion, score),' +
        ' profiles(full_name, username)'
    )
    .eq('establishment_id', establishmentId)
    .order('created_at', { ascending: false });
  return { source: 'supabase', data: data || [], error: error || null };
}

export async function createReview(payload) {
  if (!isSupabaseConfigured || !supabase) {
    return { data: null, error: new Error('Supabase nao configurado.') };
  }
  if (!payload || !payload.establishmentId) {
    return { data: null, error: new Error('Estabelecimento obrigatorio.') };
  }
  if (!payload.criteria || typeof payload.criteria !== 'object') {
    return { data: null, error: new Error('Criterios ausentes.') };
  }
  const { data: review, error: reviewErr } = await supabase
    .from('reviews')
    .insert({
      establishment_id: payload.establishmentId,
      anonymous: !!payload.anonymous,
      body: (payload.body || '').trim() || null,
    })
    .select()
    .single();
  if (reviewErr) return { data: null, error: reviewErr };

  const rows = Object.entries(payload.criteria)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([criterion, score]) => ({ review_id: review.id, criterion, score: Number(score) }));
  if (rows.length) {
    const { error: cErr } = await supabase.from('review_criteria').insert(rows);
    if (cErr) return { data: review, error: cErr };
  }
  return { data: review, error: null };
}

export async function updateReview(id, payload) {
  if (!isSupabaseConfigured || !supabase) {
    return { data: null, error: new Error('Supabase nao configurado.') };
  }
  const update = {};
  if (payload.body !== undefined) update.body = (payload.body || '').trim() || null;
  if (payload.anonymous !== undefined) update.anonymous = !!payload.anonymous;
  const { data, error } = await supabase
    .from('reviews')
    .update(update)
    .eq('id', id)
    .select()
    .single();
  if (error) return { data: null, error };
  if (payload.criteria && typeof payload.criteria === 'object') {
    const { error: delErr } = await supabase.from('review_criteria').delete().eq('review_id', id);
    if (delErr) return { data, error: delErr };
    const rows = Object.entries(payload.criteria)
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .map(([criterion, score]) => ({ review_id: id, criterion, score: Number(score) }));
    if (rows.length) {
      const { error: insErr } = await supabase.from('review_criteria').insert(rows);
      if (insErr) return { data, error: insErr };
    }
  }
  return { data, error };
}

export async function deleteReview(id) {
  if (!isSupabaseConfigured || !supabase) {
    return { data: null, error: new Error('Supabase nao configurado.') };
  }
  const { data, error } = await supabase.from('reviews').delete().eq('id', id).select().single();
  return { data, error };
}

// =====================================================================
// COMENTARIOS (sobre avaliacoes)
// =====================================================================

export async function listCommentsByReview(reviewId) {
  if (!isSupabaseConfigured || !supabase || !reviewId) {
    return { source: 'demo', data: [], error: null };
  }
  const { data, error } = await supabase
    .from('comments')
    .select(
      'id, body, created_at, author_id,' +
        ' profiles(full_name, username)'
    )
    .eq('review_id', reviewId)
    .order('created_at', { ascending: true });
  return { source: 'supabase', data: data || [], error: error || null };
}

export async function createComment(payload) {
  if (!isSupabaseConfigured || !supabase) {
    return { data: null, error: new Error('Supabase nao configurado.') };
  }
  if (!payload || !payload.reviewId) {
    return { data: null, error: new Error('Avaliacao obrigatoria.') };
  }
  if (!payload.body || !payload.body.trim()) {
    return { data: null, error: new Error('Comentario vazio.') };
  }
  // O schema de comments tem apenas review_id; author_id sera resolvido por RLS/trigger.
  const { data, error } = await supabase
    .from('comments')
    .insert({ review_id: payload.reviewId, body: payload.body.trim() })
    .select('id, body, created_at, author_id, profiles(full_name, username)')
    .single();
  return { data, error };
}

export async function deleteComment(id) {
  if (!isSupabaseConfigured || !supabase) {
    return { data: null, error: new Error('Supabase nao configurado.') };
  }
  const { data, error } = await supabase.from('comments').delete().eq('id', id).select().single();
  return { data, error };
}

// =====================================================================
// PUBLICACOES (feed)
// =====================================================================

// Lista as publicacoes visiveis para o usuario atual:
// - todas as publicacoes publicas
// - as proprias publicacoes (ainda que 'private')
// Retorna join com profiles e establishments para exibicao na UI.
export async function listFeedPosts({ limit = 30 } = {}) {
  if (!isSupabaseConfigured || !supabase) {
    return { source: 'demo', data: [], error: null };
  }
  const { data, error } = await supabase
    .from('posts')
    .select(
      'id, author_id, establishment_id, body, created_at, visibility,' +
        ' profiles(full_name, username),' +
        ' establishments(id, name, city, state, category, cover_url)'
    )
    .eq('visibility', 'public')
    .order('created_at', { ascending: false })
    .limit(limit);
  return { source: 'supabase', data: data || [], error: error || null };
}

// Lista apenas as publicacoes do usuario logado.
export async function listMyPosts() {
  if (!isSupabaseConfigured || !supabase) {
    return { data: [], error: null };
  }
  const { data, error } = await supabase
    .from('posts')
    .select(
      'id, author_id, establishment_id, body, created_at, visibility,' +
        ' profiles(full_name, username),' +
        ' establishments(id, name, city, state, category, cover_url)'
    )
    .order('created_at', { ascending: false });
  return { data: data || [], error: error || null };
}

// Cria uma publicacao. author_id e resolvido pelo banco (auth.uid()).
export async function createPost(payload) {
  if (!isSupabaseConfigured || !supabase) {
    return { data: null, error: new Error('Supabase nao configurado.') };
  }
  if (!payload || !payload.body || !payload.body.trim()) {
    return { data: null, error: new Error('Escreva algum texto para publicar.') };
  }
  const insert = {
    body: payload.body.trim(),
    visibility: payload.visibility || 'public',
  };
  if (payload.establishment_id) insert.establishment_id = payload.establishment_id;
  const { data, error } = await supabase
    .from('posts')
    .insert(insert)
    .select(
      'id, author_id, establishment_id, body, created_at, visibility,' +
        ' profiles(full_name, username),' +
        ' establishments(id, name, city, state, category, cover_url)'
    )
    .single();
  return { data, error };
}

// Exclui uma publicacao propria (RLS garante).
export async function deletePost(id) {
  if (!isSupabaseConfigured || !supabase) {
    return { data: null, error: new Error('Supabase nao configurado.') };
  }
  const { data, error } = await supabase.from('posts').delete().eq('id', id).select().single();
  return { data, error };
}
