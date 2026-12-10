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

// =====================================================================
// MENSAGENS (conversas, participantes e mensagens)
// =====================================================================

async function currentUserId() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data?.user?.id || null;
}

// Lista as conversas do usuario atual com:
//  - os outros participantes (nome/@username)
//  - a ultima mensagem
//  - a quantidade de mensagens nao lidas
// Tudo via RLS: so enxergamos conversas em que participamos.
export async function listMyConversations() {
  if (!isSupabaseConfigured || !supabase) {
    return { source: 'demo', data: [], error: null };
  }
  const meId = await currentUserId();
  if (!meId) return { data: [], error: new Error('Entre na sua conta para ver as mensagens.') };

  const { data: mine, error: mineErr } = await supabase
    .from('conversation_participants')
    .select('conversation_id')
    .eq('profile_id', meId);
  if (mineErr) return { data: [], error: mineErr };

  const ids = [...new Set((mine || []).map((r) => r.conversation_id))];
  if (!ids.length) return { data: [], error: null };

  const [conversationsRes, participantsRes, messagesRes] = await Promise.all([
    supabase.from('conversations').select('id, created_at').in('id', ids),
    supabase
      .from('conversation_participants')
      .select('conversation_id, profile_id, profiles(id, full_name, username, avatar_url)')
      .in('conversation_id', ids),
    supabase
      .from('messages')
      .select('id, conversation_id, sender_id, body, read_at, created_at')
      .in('conversation_id', ids)
      .order('created_at', { ascending: false })
      .limit(500),
  ]);

  if (conversationsRes.error) return { data: [], error: conversationsRes.error };
  if (participantsRes.error) return { data: [], error: participantsRes.error };
  if (messagesRes.error) return { data: [], error: messagesRes.error };

  const byId = new Map();
  for (const id of ids) byId.set(id, { id, createdAt: null, participants: [], messages: [] });

  for (const row of conversationsRes.data || []) {
    const conv = byId.get(row.id);
    if (conv) conv.createdAt = row.created_at;
  }
  for (const row of participantsRes.data || []) {
    const conv = byId.get(row.conversation_id);
    if (!conv) continue;
    conv.participants.push(
      row.profiles
        ? {
            id: row.profile_id,
            full_name: row.profiles.full_name,
            username: row.profiles.username,
            avatar_url: row.profiles.avatar_url,
          }
        : { id: row.profile_id, full_name: null, username: null, avatar_url: null }
    );
  }
  for (const msg of messagesRes.data || []) {
    const conv = byId.get(msg.conversation_id);
    if (conv) conv.messages.push(msg);
  }

  const conversations = [...byId.values()]
    .map((conv) => {
      const others = conv.participants.filter((p) => p.id !== meId);
      const lastMessage = conv.messages[0] || null;
      const unread = conv.messages.filter((m) => m.sender_id !== meId && !m.read_at).length;
      return {
        id: conv.id,
        createdAt: conv.createdAt,
        participants: conv.participants,
        others,
        lastMessage,
        lastAt: lastMessage ? lastMessage.created_at : conv.createdAt,
        unread,
      };
    })
    .sort((a, b) => new Date(b.lastAt || 0) - new Date(a.lastAt || 0));

  return { source: 'supabase', data: conversations, error: null };
}

// Busca pessoas para iniciar uma conversa (somente perfis publicos).
export async function searchProfiles(term = '') {
  if (!isSupabaseConfigured || !supabase) {
    return { data: [], error: null };
  }
  const meId = await currentUserId();
  if (!meId) return { data: [], error: new Error('Entre na sua conta.') };

  const q = String(term || '').replace(/[,%()]/g, ' ').trim();
  let query = supabase
    .from('profiles')
    .select('id, full_name, username, avatar_url, role')
    .neq('id', meId)
    .order('full_name')
    .limit(12);
  if (q) query = query.or(`username.ilike.%${q}%,full_name.ilike.%${q}%`);

  const { data, error } = await query;
  return { data: data || [], error: error || null };
}

// Cria (ou reaproveita) uma conversa 1:1 e devolve o id.
export async function startConversation(otherProfileId) {
  if (!isSupabaseConfigured || !supabase) {
    return { conversationId: null, error: new Error('Supabase nao configurado.') };
  }
  if (!otherProfileId) {
    return { conversationId: null, error: new Error('Escolha uma pessoa para conversar.') };
  }
  const { data, error } = await supabase.rpc('create_conversation', {
    participant_ids: [otherProfileId],
  });
  return { conversationId: data || null, error: error || null };
}

// Lista as mensagens de uma conversa em ordem cronologica.
export async function listMessages(conversationId) {
  if (!isSupabaseConfigured || !supabase || !conversationId) {
    return { data: [], error: null };
  }
  const { data, error } = await supabase
    .from('messages')
    .select('id, conversation_id, sender_id, body, read_at, created_at')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true })
    .limit(500);
  return { data: data || [], error: error || null };
}

// Envia uma mensagem como o usuario autenticado.
export async function sendMessage(conversationId, body) {
  if (!isSupabaseConfigured || !supabase) {
    return { data: null, error: new Error('Supabase nao configurado.') };
  }
  if (!conversationId) return { data: null, error: new Error('Conversa obrigatoria.') };
  const text = String(body || '').trim();
  if (!text) return { data: null, error: new Error('Escreva uma mensagem.') };

  const meId = await currentUserId();
  if (!meId) return { data: null, error: new Error('Entre na sua conta para enviar.') };

  const { data, error } = await supabase
    .from('messages')
    .insert({ conversation_id: conversationId, sender_id: meId, body: text })
    .select('id, conversation_id, sender_id, body, read_at, created_at')
    .single();
  return { data, error };
}

// Marca como lidas as mensagens recebidas da conversa (RPC segura).
export async function markConversationRead(conversationId) {
  if (!isSupabaseConfigured || !supabase || !conversationId) {
    return { data: 0, error: null };
  }
  const { data, error } = await supabase.rpc('mark_conversation_read', {
    p_conversation_id: conversationId,
  });
  return { data: data || 0, error: error || null };
}

// Assina novas mensagens em tempo real. A RLS do Supabase garante que so
// chegam mensagens de conversas em que o usuario participa.
// Devolve uma funcao para cancelar a assinatura.
export function subscribeToMessages(onInsert) {
  if (!isSupabaseConfigured || !supabase || typeof onInsert !== 'function') {
    return () => {};
  }
  const channel = supabase
    .channel('papando-messages-' + Math.random().toString(36).slice(2))
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'messages' },
      (payload) => onInsert(payload.new)
    )
    .subscribe();
  return () => {
    try {
      supabase.removeChannel(channel);
    } catch {
      /* canal ja removido */
    }
  };
}

