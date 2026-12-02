// src/components/ProductForm.jsx
// Modal usado pelo "Painel do proprietario" para criar ou editar um produto.
// O `initial` define se e um cadastro novo (null) ou uma edicao (objeto).
// O `establishmentId` e obrigatorio para novos produtos.

import { useState, useEffect } from 'react';
import { X, CheckCircle2, AlertCircle } from 'lucide-react';
import { createProduct, updateProduct } from '../lib/data.js';

const EMPTY = {
  name: '',
  description: '',
  category: '',
  price: '',
  promotional_price: '',
  stock: '',
  available: true,
};

function fromInitial(initial) {
  if (!initial) return EMPTY;
  return {
    name: initial.name || '',
    description: initial.description || '',
    category: initial.category || '',
    price: initial.price ?? '',
    promotional_price: initial.promotional_price ?? '',
    stock: initial.stock ?? '',
    available: initial.available !== false,
  };
}

export default function ProductForm({ open, onClose, onSaved, initial, establishmentId }) {
  const [form, setForm] = useState(EMPTY);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    if (open) {
      setForm(fromInitial(initial));
      setMessage(null);
    }
  }, [open, initial]);

  if (!open) return null;

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage(null);
    if (!establishmentId) {
      setMessage({ kind: 'error', text: 'Sem estabelecimento vinculado.' });
      return;
    }
    if (!form.name.trim() || form.price === '') {
      setMessage({ kind: 'error', text: 'Preencha nome e preco.' });
      return;
    }
    setSubmitting(true);
    const payload = { ...form, establishment_id: establishmentId };
    const result = initial && initial.id
      ? await updateProduct(initial.id, payload)
      : await createProduct(payload);
    setSubmitting(false);
    if (result.error) {
      setMessage({ kind: 'error', text: result.error.message || 'Erro ao salvar.' });
      return;
    }
    setMessage({
      kind: 'success',
      text: initial ? 'Produto atualizado.' : 'Produto adicionado.',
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
        <div className="eyebrow">{initial ? 'EDITAR PRODUTO' : 'NOVO PRODUTO'}</div>
        <h2>{initial ? 'Editar produto' : 'Adicionar produto'}</h2>
        <p className="muted" style={{ marginTop: -8 }}>
          Produtos cadastrados aqui aparecem no detalhe do seu estabelecimento.
        </p>

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 12, marginTop: 12 }}>
          <label>
            Nome *
            <input
              value={form.name}
              onChange={(e) => update('name', e.target.value)}
              required
              placeholder="Ex.: Smash da Casa"
            />
          </label>
          <label>
            Categoria
            <input
              value={form.category}
              onChange={(e) => update('category', e.target.value)}
              placeholder="Ex.: Hamburguer"
            />
          </label>
          <div style={{ display: 'grid', gap: 12, gridTemplateColumns: '1fr 1fr' }}>
            <label>
              Preco (R$) *
              <input
                type="number"
                min="0"
                step=".01"
                value={form.price}
                onChange={(e) => update('price', e.target.value)}
                required
              />
            </label>
            <label>
              Preco promocional
              <input
                type="number"
                min="0"
                step=".01"
                value={form.promotional_price}
                onChange={(e) => update('promotional_price', e.target.value)}
                placeholder="Opcional"
              />
            </label>
          </div>
          <label>
            Estoque
            <input
              type="number"
              min="0"
              value={form.stock}
              onChange={(e) => update('stock', e.target.value)}
              placeholder="Opcional"
            />
          </label>
          <label>
            Descricao
            <textarea
              value={form.description}
              onChange={(e) => update('description', e.target.value)}
              rows={3}
              placeholder="Conte um pouco desse produto..."
            />
          </label>
          <label className="check-label">
            <input
              type="checkbox"
              checked={form.available}
              onChange={(e) => update('available', e.target.checked)}
            />
            Disponivel para venda
          </label>

          <button type="submit" className="primary full" disabled={submitting}>
            {submitting
              ? 'Salvando...'
              : initial
              ? 'Salvar alteracoes'
              : 'Adicionar produto'}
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
