import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MessageCircle, Plus, Search, Send, X, LogIn, RefreshCw } from 'lucide-react';
import {
  listMyConversations,
  listMessages,
  sendMessage,
  markConversationRead,
  searchProfiles,
  startConversation,
  subscribeToMessages,
} from '../lib/data.js';

function initialsOf(name) {
  const letters = String(name || '')
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
  return letters || 'PA';
}

function nameOf(person) {
  if (!person) return 'Usuário';
  return person.full_name || person.username || 'Usuário';
}

function handleOf(person) {
  return person && person.username ? '@' + person.username : '';
}

// "agora", "há 5 min", "14:32", "ontem", "03/12"
function formatRelative(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diff = (Date.now() - date.getTime()) / 1000;
  if (diff < 60) return 'agora';
  if (diff < 3600) return `há ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (diff < 172800) return 'ontem';
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

function formatClock(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

export default function MessagesPage({ user, profile, isSupabaseConfigured, toast, onLogin, onUnreadChange }) {
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [activeSnapshot, setActiveSnapshot] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [listLoading, setListLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');

  const [newChatOpen, setNewChatOpen] = useState(false);
  const [people, setPeople] = useState([]);
  const [peopleQuery, setPeopleQuery] = useState('');
  const [peopleLoading, setPeopleLoading] = useState(false);
  const [creating, setCreating] = useState(false);

  const listRef = useRef(null);
  const activeIdRef = useRef(null);
  const refreshTimer = useRef(null);
  const inputRef = useRef(null);

  const activeConversation = useMemo(
    () => conversations.find((conv) => conv.id === activeId) || activeSnapshot,
    [conversations, activeId, activeSnapshot]
  );
  const activeOther = activeConversation && activeConversation.others ? activeConversation.others[0] : null;

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  // ---------------------------------------------------------------
  // Lista de conversas
  // ---------------------------------------------------------------
  async function loadConversations({ silent = false } = {}) {
    if (!isSupabaseConfigured || !user) {
      setConversations([]);
      setListLoading(false);
      return;
    }
    if (!silent) setListLoading(true);
    const { data, error: loadError } = await listMyConversations();
    if (loadError) {
      console.error('[Pap&ando] Falha ao buscar conversas:', loadError);
      if (!silent) setError(loadError.message || 'Não foi possível carregar as conversas.');
    } else {
      setConversations(data || []);
      if (!silent) setError('');
    }
    if (!silent) setListLoading(false);
  }

  function scheduleConversationRefresh() {
    if (refreshTimer.current) clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(() => {
      refreshTimer.current = null;
      loadConversations({ silent: true });
    }, 400);
  }

  useEffect(() => {
    loadConversations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSupabaseConfigured, user]);

  // Informa o total de nao lidas para o badge da sidebar
  useEffect(() => {
    if (typeof onUnreadChange !== 'function') return;
    const total = conversations.reduce((sum, conv) => sum + (conv.unread || 0), 0);
    onUnreadChange(total);
  }, [conversations, onUnreadChange]);

  // ---------------------------------------------------------------
  // Mensagens da conversa ativa
  // ---------------------------------------------------------------
  async function loadActiveMessages(conversationId) {
    setMessagesLoading(true);
    const { data, error: loadError } = await listMessages(conversationId);
    if (loadError) {
      console.error('[Pap&ando] Falha ao buscar mensagens:', loadError);
      setError(loadError.message || 'Não foi possível carregar as mensagens.');
    } else {
      setMessages(Array.isArray(data) ? data : []);
    }
    setMessagesLoading(false);
  }

  useEffect(() => {
    if (!activeId) {
      setMessages([]);
      return;
    }
    let cancelled = false;
    (async () => {
      await loadActiveMessages(activeId);
      if (cancelled) return;
      // marca as mensagens recebidas como lidas
      await markConversationRead(activeId);
      if (cancelled) return;
      setConversations((prev) =>
        prev.map((conv) => (conv.id === activeId ? { ...conv, unread: 0 } : conv))
      );
      scheduleConversationRefresh();
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, isSupabaseConfigured, user]);

  // rolagem automatica para a ultima mensagem
  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, activeId]);

  // ---------------------------------------------------------------
  // Tempo real (com polling de seguranca caso o Realtime nao esteja ativo)
  // ---------------------------------------------------------------
  useEffect(() => {
    if (!isSupabaseConfigured || !user) return undefined;

    const unsubscribe = subscribeToMessages((message) => {
      if (!message || !message.conversation_id) return;

      if (message.conversation_id === activeIdRef.current) {
        setMessages((prev) => {
          if (prev.some((item) => item.id === message.id)) return prev;
          return [...prev, message];
        });
        if (message.sender_id !== user.id) markConversationRead(message.conversation_id);
      }
      scheduleConversationRefresh();
    });

    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSupabaseConfigured, user]);

  useEffect(() => {
    if (!isSupabaseConfigured || !user || !activeId) return undefined;
    const timer = setInterval(async () => {
      const { data } = await listMessages(activeId);
      if (!Array.isArray(data)) return;
      setMessages((prev) => {
        const prevLast = prev.length ? prev[prev.length - 1].id : null;
        const nextLast = data.length ? data[data.length - 1].id : null;
        if (prev.length === data.length && prevLast === nextLast) return prev;
        return data;
      });
    }, 12000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSupabaseConfigured, user, activeId]);

  // ---------------------------------------------------------------
  // Acoes
  // ---------------------------------------------------------------
  function openConversation(conv) {
    setError('');
    setActiveSnapshot(conv);
    setActiveId(conv.id);
    setConversations((prev) =>
      prev.map((item) => (item.id === conv.id ? { ...item, unread: 0 } : item))
    );
    setTimeout(() => inputRef.current && inputRef.current.focus(), 60);
  }

  async function handleSend() {
    const text = draft.trim();
    if (!text || !activeId || sending) return;
    setSending(true);
    const { data, error: sendError } = await sendMessage(activeId, text);
    if (sendError) {
      console.error('[Pap&ando] Falha ao enviar mensagem:', sendError);
      setError(sendError.message || 'Não foi possível enviar a mensagem.');
    } else {
      setDraft('');
      setError('');
      if (data) {
        setMessages((prev) => (prev.some((item) => item.id === data.id) ? prev : [...prev, data]));
      }
      scheduleConversationRefresh();
    }
    setSending(false);
  }

  // ---------------------------------------------------------------
  // Nova conversa
  // ---------------------------------------------------------------
  useEffect(() => {
    if (!newChatOpen || !isSupabaseConfigured || !user) return undefined;
    let cancelled = false;
    setPeopleLoading(true);
    const timer = setTimeout(async () => {
      const { data, error: searchError } = await searchProfiles(peopleQuery);
      if (cancelled) return;
      if (searchError) {
        console.error('[Pap&ando] Falha ao buscar pessoas:', searchError);
        setError(searchError.message || 'Não foi possível buscar pessoas.');
      } else {
        setPeople(data || []);
      }
      setPeopleLoading(false);
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [newChatOpen, peopleQuery, isSupabaseConfigured, user]);

  async function handleStartConversation(person) {
    if (!person || creating) return;
    setCreating(true);
    setError('');
    const { conversationId, error: startError } = await startConversation(person.id);
    if (startError) {
      console.error('[Pap&ando] Falha ao criar conversa:', startError);
      setError(startError.message || 'Não foi possível iniciar a conversa.');
      setCreating(false);
      return;
    }
    const { data } = await listMyConversations();
    const list = data || [];
    setConversations(list);
    const conv = list.find((item) => item.id === conversationId);
    if (conv) {
      openConversation(conv);
    } else {
      setActiveSnapshot({
        id: conversationId,
        others: [person],
        lastMessage: null,
        unread: 0,
      });
      setActiveId(conversationId);
    }
    setNewChatOpen(false);
    setPeopleQuery('');
    setCreating(false);
    toast?.('Conversa iniciada.');
    setTimeout(() => inputRef.current && inputRef.current.focus(), 80);
  }

  // ---------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------
  const filteredConversations = conversations.filter((conv) => {
    if (!filter.trim()) return true;
    const term = filter.trim().toLowerCase();
    return conv.others.some((person) => nameOf(person).toLowerCase().includes(term));
  });

  if (!isSupabaseConfigured) {
    return <DemoPreview />;
  }

  if (!user) {
    return (
      <div className="chat-layout">
        <div className="chat-list">
          <div className="chat-search">
            <Search />
            <input placeholder="Buscar conversa" disabled />
          </div>
          {['Gabriel Oliveira', 'Beatriz Costa', 'Lucas Mendes'].map((name) => (
            <button className="chat-person" disabled key={name}>
              <div className="avatar">{initialsOf(name)}</div>
              <div>
                <b>{name}</b>
                <small>Prévia demonstrativa</small>
              </div>
            </button>
          ))}
        </div>
        <div className="chat-window">
          <div className="chat-empty">
            <LogIn size={32} />
            <b>Entre para conversar</b>
            <p>As mensagens reais ficam disponíveis depois do login.</p>
            <button className="primary" onClick={onLogin}>
              <LogIn size={16} /> Entrar ou cadastrar
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="chat-layout">
        <div className="chat-list">
          <div className="chat-list-tools">
            <div className="chat-search">
              <Search />
              <input
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                placeholder="Buscar conversa"
              />
            </div>
            <button className="chat-new" onClick={() => setNewChatOpen(true)} title="Nova conversa">
              <Plus size={16} />
            </button>
          </div>

          {listLoading ? (
            <p className="chat-hint">Carregando conversas...</p>
          ) : filteredConversations.length === 0 ? (
            <div className="chat-hint-box">
              <MessageCircle size={22} />
              <b>Nenhuma conversa ainda</b>
              <p>Comece conversando com alguém da comunidade.</p>
              <button className="outline" onClick={() => setNewChatOpen(true)}>
                <Plus size={14} /> Nova conversa
              </button>
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const person = conv.others[0];
              const title = person ? nameOf(person) : 'Conversa';
              return (
                <button
                  key={conv.id}
                  className={'chat-person' + (conv.id === activeId ? ' active' : '')}
                  onClick={() => openConversation(conv)}
                >
                  <div className="avatar">{initialsOf(title)}</div>
                  <div className="chat-person-copy">
                    <b>{title}</b>
                    <small>
                      {conv.lastMessage
                        ? conv.lastMessage.body.length > 38
                          ? conv.lastMessage.body.slice(0, 38) + '…'
                          : conv.lastMessage.body
                        : 'Conversa iniciada'}
                    </small>
                  </div>
                  <span className="chat-time">{formatRelative(conv.lastAt)}</span>
                  {conv.unread > 0 && <em>{conv.unread > 9 ? '9+' : conv.unread}</em>}
                </button>
              );
            })
          )}
        </div>

        <div className="chat-window">
          {activeConversation ? (
            <>
              <div className="chat-head">
                <div className="avatar small">{initialsOf(nameOf(activeOther))}</div>
                <div>
                  <b>{activeOther ? nameOf(activeOther) : 'Conversa'}</b>
                  <small>
                    {handleOf(activeOther)}
                    {handleOf(activeOther) ? ' · ' : ''}
                    mensagens em tempo real
                  </small>
                </div>
              </div>

              {error && <div className="auth-message error chat-error">{error}</div>}

              <div className="msg-list" ref={listRef}>
                {messagesLoading ? (
                  <p className="chat-hint">Carregando mensagens...</p>
                ) : messages.length === 0 ? (
                  <div className="chat-empty">
                    <MessageCircle size={26} />
                    <b>Diga olá!</b>
                    <p>Envie a primeira mensagem desta conversa.</p>
                  </div>
                ) : (
                  messages.map((message) => {
                    const mine = message.sender_id === user.id;
                    return (
                      <div className={'msg-row' + (mine ? ' me' : '')} key={message.id}>
                        <div className={'msg-bubble' + (mine ? ' me' : '')}>
                          <p>{message.body}</p>
                          <small>{formatClock(message.created_at)}</small>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="chat-compose">
                <input
                  ref={inputRef}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder="Escreva uma mensagem..."
                  maxLength={2000}
                />
                <button
                  className="primary"
                  onClick={handleSend}
                  disabled={!draft.trim() || sending}
                  title="Enviar"
                >
                  <Send size={17} />
                </button>
              </div>
            </>
          ) : (
            <div className="chat-empty">
              <MessageCircle size={34} />
              <b>Suas conversas</b>
              <p>Selecione uma conversa ao lado para visualizar as mensagens.</p>
              <small>Mensagens são salvas no banco e atualizadas em tempo real.</small>
              <button className="outline" onClick={() => setNewChatOpen(true)}>
                <Plus size={14} /> Iniciar conversa
              </button>
            </div>
          )}
        </div>
      </div>

      {newChatOpen && (
        <div className="modal-backdrop" onClick={() => setNewChatOpen(false)}>
          <div className="modal msg-modal" onClick={(event) => event.stopPropagation()}>
            <button className="modal-close" onClick={() => setNewChatOpen(false)}>
              <X />
            </button>
            <div className="eyebrow">NOVA CONVERSA</div>
            <h2>Com quem você quer conversar?</h2>
            <p className="muted">Busque pelo nome ou @usuário.</p>
            <div className="chat-search mt">
              <Search />
              <input
                value={peopleQuery}
                onChange={(event) => setPeopleQuery(event.target.value)}
                placeholder="Buscar pessoa..."
                autoFocus
              />
              {peopleLoading && <RefreshCw size={14} className="spin" />}
            </div>
            <div className="people-list">
              {!peopleLoading && people.length === 0 && (
                <p className="chat-hint">Nenhum perfil encontrado.</p>
              )}
              {people.map((person) => (
                <button
                  className="chat-person"
                  key={person.id}
                  disabled={creating}
                  onClick={() => handleStartConversation(person)}
                >
                  <div className="avatar small">{initialsOf(nameOf(person))}</div>
                  <div className="chat-person-copy">
                    <b>{nameOf(person)}</b>
                    <small>{handleOf(person)}</small>
                  </div>
                  <span className="chat-cta">{creating ? '...' : 'Conversar'}</span>
                </button>
              ))}
            </div>
            {error && <div className="auth-message error">{error}</div>}
          </div>
        </div>
      )}
    </>
  );
}

function DemoPreview() {
  return (
    <>
      <div className="chat-layout">
        <div className="chat-list">
          <div className="chat-search">
            <Search />
            <input placeholder="Buscar conversa" disabled />
          </div>
          {['Gabriel Oliveira', 'Beatriz Costa', 'Lucas Mendes'].map((name, index) => (
            <button className="chat-person" disabled key={name}>
              <div className="avatar">{initialsOf(name)}</div>
              <div>
                <b>{name}</b>
                <small>
                  {['Você precisa provar aquele smash!', 'Obrigada pela dica 💛', 'Vamos marcar um café?'][index]}
                </small>
              </div>
              {index === 0 && <em>2</em>}
            </button>
          ))}
        </div>
        <div className="chat-window">
          <div className="chat-empty">
            <MessageCircle size={34} />
            <b>Suas conversas</b>
            <p>Selecione uma conversa para visualizar as mensagens.</p>
            <small>
              Mensagens são apenas uma prévia demonstrativa. Configure o Supabase para ativar o chat real.
            </small>
          </div>
          <div className="chat-compose">
            <input placeholder="Escreva uma mensagem..." disabled />
            <button className="primary" disabled>
              <Send size={17} />
            </button>
          </div>
        </div>
      </div>
      <p className="note">O chat real exige Supabase configurado (.env.local) e a migração da Fase 6 aplicada no banco.</p>
    </>
  );
}
