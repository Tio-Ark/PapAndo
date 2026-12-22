import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ClipboardList,
  Clock,
  Loader2,
  MapPin,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Store,
  X,
} from 'lucide-react';
import { listModerationQueue, moderateEstablishment, moderationErrorMessage } from '../lib/data.js';

const STATUS_LABEL = {
  pending: 'Pendente',
  under_review: 'Em análise',
  approved: 'Aprovado',
  rejected: 'Rejeitado',
  suspended: 'Suspenso',
};

const STATUS_TONE = {
  pending: 'pending',
  under_review: 'pending',
  approved: 'ok',
  rejected: 'reject',
  suspended: 'reject',
};

function formatDate(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function daysAgo(iso) {
  if (!iso) return null;
  const diff = (Date.now() - new Date(iso).getTime()) / 86400000;
  if (Number.isNaN(diff)) return null;
  return Math.floor(diff);
}

export default function ModerationQueue({ isAdmin, isSupabaseConfigured, toast, onChanged }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [filter, setFilter] = useState('pending');
  const [expanded, setExpanded] = useState({});

  const load = useCallback(
    async (silent = false) => {
      if (!isSupabaseConfigured || !isAdmin) {
        setRows([]);
        setLoading(false);
        return;
      }
      if (!silent) setLoading(true);
      const { data, error: loadError } = await listModerationQueue();
      if (loadError) {
        console.error('[Pap&ando] Falha ao carregar a fila de moderação:', loadError);
        if (!silent) setError(moderationErrorMessage(loadError));
        setRows([]);
      } else {
        setRows(data || []);
        if (!silent) setError('');
      }
      if (!silent) setLoading(false);
    },
    [isAdmin, isSupabaseConfigured]
  );

  useEffect(() => {
    load();
  }, [load]);

  async function act(row, status) {
    if (busyId) return;
    setBusyId(row.id);
    const { error: actError } = await moderateEstablishment(row.id, status);
    if (actError) {
      const message = moderationErrorMessage(actError);
      setError(message);
      toast?.(message);
    } else {
      toast?.(`"${row.name}" ${status === 'approved' ? 'aprovado' : status === 'rejected' ? 'rejeitado' : status === 'suspended' ? 'suspenso' : 'devolvido para análise'}.`);
      setError('');
      await load(true);
      if (typeof onChanged === 'function') onChanged(status, row);
    }
    setBusyId(null);
  }

  if (!isAdmin) {
    return (
      <div className="panel admin-lock">
        <ShieldAlert size={26} />
        <div>
          <b>Acesso restrito</b>
          <p>
            A fila de moderação é visível apenas para administradores. Seu papel atual não permite aprovar,
            rejeitar ou suspender estabelecimentos.
          </p>
        </div>
      </div>
    );
  }

  const counts = rows.reduce(
    (acc, row) => {
      acc.all += 1;
      if (row.status === 'pending') acc.pending += 1;
      if (row.status === 'under_review') acc.review += 1;
      if (row.status === 'rejected') acc.rejected += 1;
      if (row.status === 'suspended') acc.suspended += 1;
      return acc;
    },
    { all: 0, pending: 0, review: 0, rejected: 0, suspended: 0 }
  );

  const visible = rows.filter((row) => {
    if (filter === 'all') return true;
    if (filter === 'pending') return row.status === 'pending' || row.status === 'under_review';
    return row.status === filter;
  });

  return (
    <div className="panel moderation-panel">
      <div className="section-head">
        <div>
          <div className="eyebrow">FILA DE MODERAÇÃO</div>
          <h2>Estabelecimentos</h2>
        </div>
        <button className="outline" onClick={() => load()} disabled={loading} title="Atualizar fila">
          {loading ? <Loader2 size={15} className="spin" /> : <RefreshCw size={15} />} Atualizar
        </button>
      </div>

      <div className="tabs moderation-tabs">
        {[
          ['pending', `Aguardando (${counts.pending + counts.review})`],
          ['rejected', `Rejeitados (${counts.rejected})`],
          ['suspended', `Suspensos (${counts.suspended})`],
          ['all', `Todos (${counts.all})`],
        ].map(([key, label]) => (
          <button
            key={key}
            className={'tab' + (filter === key ? ' active' : '')}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <div className="auth-message error">{error}</div>}

      {loading ? (
        <p className="muted moderation-empty">Carregando estabelecimentos...</p>
      ) : visible.length === 0 ? (
        <div className="moderation-empty">
          <ShieldCheck size={26} />
          <b>
            {filter === 'pending' ? 'Nada aguardando aprovação' : 'Nenhum estabelecimento nesta lista'}
          </b>
          <p>
            {filter === 'pending'
              ? 'Quando um proprietário cadastrar um novo estabelecimento, ele aparecerá aqui para análise.'
              : 'Troque o filtro para ver outras situações.'}
          </p>
        </div>
      ) : (
        <div className="moderation-list">
          {visible.map((row) => {
            const days = daysAgo(row.created_at);
            const isOpen = !!expanded[row.id];
            const busy = busyId === row.id;
            return (
              <article className={'moderation-item' + (isOpen ? ' open' : '')} key={row.id}>
                <div className="moderation-main">
                  <div className="moderation-icon">
                    <Store size={18} />
                  </div>
                  <div className="moderation-info">
                    <div className="moderation-title">
                      <b>{row.name}</b>
                      <span className={'status ' + (STATUS_TONE[row.status] || 'pending')}>
                        {STATUS_LABEL[row.status] || row.status}
                      </span>
                    </div>
                    <small className="muted moderation-meta">
                      {row.category} · {row.city}
                      {row.state ? ', ' + row.state : ''}
                      {row.created_at && <> · enviado em {formatDate(row.created_at)}</>}
                      {days !== null && days >= 0 && <> ({days === 0 ? 'hoje' : days === 1 ? 'há 1 dia' : `há ${days} dias`})</>}
                    </small>
                    <small className="muted moderation-owner">Responsável: {row.owner_names}</small>
                  </div>
                  <button
                    className="moderation-toggle"
                    onClick={() => setExpanded((prev) => ({ ...prev, [row.id]: !prev[row.id] }))}
                    title={isOpen ? 'Ocultar detalhes' : 'Ver detalhes'}
                  >
                    <ChevronDown size={17} />
                  </button>
                </div>

                {isOpen && (
                  <div className="moderation-details">
                    <p><ClipboardList size={13} /> <b>Nome fantasia:</b> {row.name}</p>
                    {row.legal_name && <p><ClipboardList size={13} /> <b>Razão social:</b> {row.legal_name}</p>}
                    {row.cnpj && <p><ClipboardList size={13} /> <b>CNPJ:</b> {row.cnpj}</p>}
                    <p><ClipboardList size={13} /> <b>Contato (e-mail da conta):</b> {row.owner_emails}</p>
                    {row.phone && <p><ClipboardList size={13} /> <b>Telefone:</b> {row.phone}</p>}
                    <p>
                      <MapPin size={13} /> <b>Endereço:</b> {row.address || 'não informado'} — {row.city}
                      {row.state ? ', ' + row.state : ''}
                    </p>
                    {row.description && <p><ClipboardList size={13} /> <b>Descrição:</b> {row.description}</p>}
                    <p className="moderation-hint">
                      <Clock size={13} /> Confira se os dados conferem com o documento antes de aprovar.
                    </p>
                  </div>
                )}

                <div className="moderation-actions">
                  {(row.status === 'pending' || row.status === 'under_review') && (
                    <>
                      <button className="approve" onClick={() => act(row, 'approved')} disabled={busy}>
                        <Check size={14} /> Aprovar
                      </button>
                      <button className="reject" onClick={() => act(row, 'rejected')} disabled={busy}>
                        <X size={14} /> Rejeitar
                      </button>
                    </>
                  )}
                  {row.status === 'rejected' && (
                    <button className="approve" onClick={() => act(row, 'approved')} disabled={busy}>
                      <Check size={14} /> Aprovar mesmo assim
                    </button>
                  )}
                  {row.status === 'suspended' && (
                    <>
                      <button className="approve" onClick={() => act(row, 'approved')} disabled={busy}>
                        <Check size={14} /> Reativar
                      </button>
                      <button className="reject" onClick={() => act(row, 'rejected')} disabled={busy}>
                        <X size={14} /> Rejeitar
                      </button>
                    </>
                  )}
                  {busy && <Loader2 size={15} className="spin" />}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
