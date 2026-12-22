// src/components/EstablishmentForm.jsx
// Modal usado pelo "Painel do proprietario" quando o usuario autenticado quer
// cadastrar um estabelecimento novo. Envia com status='pending'.
// So aparece quando ha usuario logado E Supabase configurado.

import { useState } from 'react';
import { X, CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.jsx';
import { createEstablishment } from '../lib/data.js';

const CATEGORIES = [
  'Lanchonete',
  'Restaurante',
  'Cafeteria',
  'Hamburgueria',
  'Pizzaria',
  'Doceria',
  'Bar',
  'Padaria',
  'Sorveteria',
  'Outros',
];

const EMPTY = {
  name: '',
  legal_name: '',
  cnpj: '',
  description: '',
  phone: '',
  address: '',
  city: '',
  state: '',
  category: 'Lanchonete',
};

export default function EstablishmentForm({ open, onClose, onCreated }) {
  const { user } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState(null);

  if (!open) return null;

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage(null);
    if (!user) {
      setMessage({ kind: 'error', text: 'Voce precisa estar logado.' });
      return;
    }
    if (!form.name.trim() || !form.city.trim() || !form.state.trim()) {
      setMessage({ kind: 'error', text: 'Preencha nome, cidade e UF.' });
      return;
    }
    setSubmitting(true);
    const { data, error } = await createEstablishment(form);
    setSubmitting(false);
    if (error) {
      const raw = error.message || '';
      let text = raw || 'Erro ao cadastrar.';
      if (/not authenticated/i.test(raw)) text = 'Sua sessão expirou. Entre novamente e tente de novo.';
      else if (/does not exist/i.test(raw)) text = 'O cadastro ainda não foi ativado no banco. Rode database/phase7_1_fix_create_establishment.sql no SQL Editor.';
      else if (/is required/i.test(raw)) text = 'Preencha nome, categoria, cidade e UF.';
      else if (/row-level security/i.test(raw)) text = 'Sem permissão para cadastrar. Verifique se você está logado.';
      setMessage({ kind: 'error', text });
      return;
    }
    setMessage({
      kind: 'success',
      text: 'Cadastro enviado para analise. Aguarde a aprovacao de um administrador.',
    });
    setTimeout(() => {
      setForm(EMPTY);
      onCreated?.({ ...form, id: data ? data.id : null });
      onClose?.();
    }, 1400);
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>
          <X />
        </button>
        <div className="eyebrow">CADASTRO DE ESTABELECIMENTO</div>
        <h2>Cadastre seu negocio no Pap&ando</h2>
        <p className="muted" style={{ marginTop: -8 }}>
          Seu estabelecimento entrara em analise. Quando aprovado por um administrador,
          voce tera acesso ao painel do proprietario para gerenciar produtos e
          acompanhar avaliacoes.
        </p>

        {!user && (
          <div className="note" style={{ marginBottom: 12 }}>
            Voce precisa estar logado para cadastrar um estabelecimento.
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 12, marginTop: 12 }}>
          <label>
            Nome fantasia *
            <input
              value={form.name}
              onChange={(e) => update('name', e.target.value)}
              placeholder="Ex.: Brasa e Pao"
              required
            />
          </label>
          <label>
            Razao social
            <input
              value={form.legal_name}
              onChange={(e) => update('legal_name', e.target.value)}
              placeholder="Ex.: Brasa e Pao LTDA"
            />
          </label>
          <label>
            CNPJ
            <input
              value={form.cnpj}
              onChange={(e) => update('cnpj', e.target.value)}
              placeholder="00.000.000/0001-00"
            />
          </label>
          <label>
            Categoria *
            <select
              value={form.category}
              onChange={(e) => update('category', e.target.value)}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label>
            Telefone
            <input
              value={form.phone}
              onChange={(e) => update('phone', e.target.value)}
              placeholder="(31) 99999-0000"
            />
          </label>
          <label>
            Endereco
            <input
              value={form.address}
              onChange={(e) => update('address', e.target.value)}
              placeholder="Rua das Palmeiras, 123"
            />
          </label>
          <div style={{ display: 'grid', gap: 12, gridTemplateColumns: '2fr 1fr' }}>
            <label>
              Cidade *
              <input
                value={form.city}
                onChange={(e) => update('city', e.target.value)}
                placeholder="Belo Horizonte"
                required
              />
            </label>
            <label>
              UF *
              <input
                value={form.state}
                onChange={(e) =>
                  update('state', e.target.value.toUpperCase().slice(0, 2))
                }
                placeholder="MG"
                maxLength={2}
                required
              />
            </label>
          </div>
          <label>
            Descricao
            <textarea
              value={form.description}
              onChange={(e) => update('description', e.target.value)}
              placeholder="Conte um pouco do seu negocio para a comunidade."
              rows={3}
            />
          </label>

          <button
            type="submit"
            className="primary full"
            disabled={submitting || !user}
          >
            {submitting ? 'Enviando...' : 'Cadastrar para analise'}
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
