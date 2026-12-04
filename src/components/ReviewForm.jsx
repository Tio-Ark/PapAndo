// src/components/ReviewForm.jsx
// Modal usado pelo Detalhes do estabelecimento para criar ou editar uma
// avaliacao. Inclui 6 criterios, corpo opcional e flag de anonimato.
// Requer usuario autenticado para salvar.

import { useEffect, useState } from 'react';
import { X, CheckCircle2, AlertCircle, Star } from 'lucide-react';
import { createReview, updateReview } from '../lib/data.js';
import { useAuth } from '../contexts/AuthContext.jsx';

export const CRITERIA = [
  { key: 'value', label: 'Valor e custo-beneficio' },
  { key: 'taste', label: 'Sabor' },
  { key: 'seasoning', label: 'Tempero' },
  { key: 'service', label: 'Atendimento' },
  { key: 'presentation', label: 'Apresentacao dos produtos' },
  { key: 'overall', label: 'Qualidade geral' },
];

function fromInitial(initial) {
  const scores = CRITERIA.map((c) => {
    const found = (initial?.criteria || []).find((rc) => rc.criterion === c.key);
    return found ? Number(found.score) : 5;
  });
  return {
    scores,
    body: initial?.body || '',
    anonymous: !!initial?.anonymous,
  };
}

export default function ReviewForm({ open, onClose, onSaved, establishmentId, initial }) {
  const { user } = useAuth();
  const [form, setForm] = useState(fromInitial(initial));
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    if (open) {
      setForm(fromInitial(initial));
      setMessage(null);
    }
  }, [open, initial]);

  if (!open) return null;

  function setScore(i, v) {
    setForm((prev) => ({ ...prev, scores: prev.scores.map((x, j) => (j === i ? v : x)) }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage(null);
    if (!user) {
      setMessage({ kind: 'error', text: 'Voce precisa estar logado para avaliar.' });
      return;
    }
    if (!establishmentId) {
      setMessage({ kind: 'error', text: 'Estabelecimento nao identificado.' });
      return;
    }
    setSubmitting(true);
    const criteria = {};
    CRITERIA.forEach((c, i) => {
      criteria[c.key] = form.scores[i];
    });
    const payload = {
      body: form.body,
      anonymous: form.anonymous,
      criteria,
    };
    const result = initial && initial.id
      ? await updateReview(initial.id, payload)
      : await createReview({ ...payload, establishmentId });
    setSubmitting(false);
    if (result.error) {
      setMessage({
        kind: 'error',
        text: result.error.message || 'Erro ao salvar avaliacao.',
      });
      return;
    }
    setMessage({
      kind: 'success',
      text: initial ? 'Avaliacao atualizada.' : 'Avaliacao publicada.',
    });
    setTimeout(() => {
      onSaved?.(result.data);
      onClose?.();
    }, 800);
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>
          <X />
        </button>
        <div className="eyebrow">COMPARTILHE SUA EXPERIENCIA</div>
        <h2>{initial ? 'Editar avaliacao' : 'Avaliar estabelecimento'}</h2>
        <p className="muted" style={{ marginTop: -8 }}>
          Sua opiniao ajuda a comunidade a escolher melhor.
        </p>

        {!user && (
          <div className="note" style={{ marginBottom: 12 }}>
            Voce precisa estar logado para publicar uma avaliacao.
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          style={{ display: 'grid', gap: 12, marginTop: 12 }}
        >
          {CRITERIA.map((c, i) => (
            <div className="rating-line" key={c.key}>
              <span>{c.label}</span>
              <div>
                {[1, 2, 3, 4, 5].map((v) => (
                  <button
                    type="button"
                    key={v}
                    className={form.scores[i] >= v ? 'star active' : 'star'}
                    onClick={() => setScore(i, v)}
                  >
                    <Star fill="currentColor" />
                  </button>
                ))}
              </div>
            </div>
          ))}
          <textarea
            value={form.body}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, body: e.target.value }))
            }
            placeholder="Conte um pouco sobre sua experiencia..."
          />
          <label className="check-label">
            <input
              type="checkbox"
              checked={form.anonymous}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, anonymous: e.target.checked }))
              }
            />
            Publicar avaliacao anonimamente
          </label>
          {form.anonymous && (
            <small className="muted">
              Seu nome nao aparecera na lista. Administradores continuam
              podendo ver a autoria real para moderacao.
            </small>
          )}
          <button
            type="submit"
            className="primary full"
            disabled={submitting || !user}
          >
            {submitting
              ? 'Publicando...'
              : initial
              ? 'Salvar alteracoes'
              : 'Publicar avaliacao'}
          </button>
          {message && (
            <div
              className={
                'auth-message ' + (message.kind === 'error' ? 'error' : 'success')
              }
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
