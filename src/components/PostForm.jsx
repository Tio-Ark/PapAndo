// src/components/PostForm.jsx
// Modal para criar uma publicacao no feed.
// O usuario pode escrever um texto e opcionalmente vincular a um
// estabelecimento aprovado (ou null para publicacao avulsa).
// So esta habilitado quando ha usuario autenticado e Supabase configurado.

import { useState } from 'react';
import { X, CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.jsx';
import { createPost } from '../lib/data.js';

export default function PostForm({ open, onClose, onCreated, establishments }) {
  const { user } = useAuth();
  const [body, setBody] = useState('');
  const [establishmentId, setEstablishmentId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState(null);

  if (!open) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage(null);
    if (!user) {
      setMessage({ kind: 'error', text: 'Voce precisa estar logado para publicar.' });
      return;
    }
    const text = body.trim();
    if (!text) {
      setMessage({ kind: 'error', text: 'Escreva algum texto para publicar.' });
      return;
    }
    setSubmitting(true);
    const { data, error } = await createPost({
      body: text,
      establishment_id: establishmentId || null,
    });
    setSubmitting(false);
    if (error) {
      setMessage({ kind: 'error', text: error.message || 'Erro ao publicar.' });
      return;
    }
    setMessage({ kind: 'success', text: 'Publicacao criada.' });
    setTimeout(() => {
      setBody('');
      setEstablishmentId('');
      onCreated?.(data);
      onClose?.();
    }, 700);
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>
          <X />
        </button>
        <div className="eyebrow">COMUNIDADE</div>
        <h2>Nova publicacao</h2>
        <p className="muted" style={{ marginTop: -8 }}>
          Compartilhe o que voce experimentou. Pode ser uma reflexao, dica
          ou um comentario livre.
        </p>

        {!user && (
          <div className="note" style={{ marginBottom: 12 }}>
            Voce precisa estar logado para publicar.
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 12, marginTop: 12 }}>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="O que voce experimentou hoje?"
            rows={5}
          />
          <label>
            Vincular a um estabelecimento (opcional)
            <select
              value={establishmentId}
              onChange={(e) => setEstablishmentId(e.target.value)}
            >
              <option value="">Sem vinculo</option>
              {(establishments || []).map((est) => (
                <option key={est.id} value={est.id}>
                  {est.name} - {est.city}
                </option>
              ))}
            </select>
          </label>

          <button type="submit" className="primary full" disabled={submitting || !user}>
            {submitting ? 'Publicando...' : 'Publicar'}
          </button>

          {message && (
            <div
              className={'auth-message ' + (message.kind === 'error' ? 'error' : 'success')}
            >
              {message.kind === 'success' ? (
                <CheckCircle2 size={16} />
              ) : (
                <AlertCircle size={16} />
              )}
              <span>{message.text}</span>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
