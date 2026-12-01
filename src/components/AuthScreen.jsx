// src/components/AuthScreen.jsx
// Modal de autenticacao com tres abas:
//   - Entrar
//   - Cadastro
//   - Esqueci a senha (link por e-mail)
//
// Quando o Supabase ainda nao foi configurado (.env.local ausente), o
// formulario continua visivel, mas o botao fica desabilitado e uma nota
// explica o motivo. Assim o visual ja fica pronto para o dia em que
// as chaves forem preenchidas.

import { useState } from 'react';
import { X, CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.jsx';

const TABS = [
  { id: 'login', label: 'Entrar' },
  { id: 'signup', label: 'Cadastro' },
  { id: 'reset', label: 'Esqueci' },
];

export default function AuthScreen({ open, onClose, initialTab = 'login' }) {
  const { signIn, signUp, resetPassword, isSupabaseConfigured } = useAuth();
  const [tab, setTab] = useState(initialTab);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState(null);

  if (!open) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage(null);
    setSubmitting(true);
    try {
      if (tab === 'login') {
        await signIn({ email, password });
        setMessage({ kind: 'success', text: 'Login realizado com sucesso.' });
        setTimeout(() => onClose?.(), 600);
      } else if (tab === 'signup') {
        if (!username.trim() || !fullName.trim()) {
          throw new Error('Preencha nome de usuario e nome completo.');
        }
        if (!/^[a-zA-Z0-9._-]+$/.test(username.trim())) {
          throw new Error('Nome de usuario pode ter letras, numeros, ponto, underline ou hifen.');
        }
        await signUp({
          email,
          password,
          username: username.trim(),
          fullName: fullName.trim(),
        });
        setMessage({
          kind: 'success',
          text: 'Cadastro criado. Verifique o e-mail para confirmar a conta.',
        });
      } else if (tab === 'reset') {
        await resetPassword(email);
        setMessage({
          kind: 'success',
          text: 'Se o e-mail existir, um link de recuperacao foi enviado.',
        });
      }
    } catch (err) {
      setMessage({ kind: 'error', text: err?.message || 'Ocorreu um erro.' });
    } finally {
      setSubmitting(false);
    }
  }

  const eyebrow =
    tab === 'login' ? 'ENTRAR' : tab === 'signup' ? 'CRIAR CONTA' : 'RECUPERAR SENHA';
  const title =
    tab === 'login'
      ? 'Acesse sua conta'
      : tab === 'signup'
      ? 'Criar conta no Pap&ando'
      : 'Redefinir senha';
  const cta =
    tab === 'login'
      ? 'Entrar'
      : tab === 'signup'
      ? 'Criar conta'
      : 'Enviar link de recuperacao';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>
          <X />
        </button>

        <div className="eyebrow">{eyebrow}</div>
        <h2>{title}</h2>
        <p className="muted" style={{ marginTop: -8 }}>
          {tab === 'login' && 'Entre com seu e-mail e senha para voltar a saborear.'}
          {tab === 'signup' && 'Seu cadastro criara um perfil automatico na plataforma.'}
          {tab === 'reset' && 'Voce recebera um link por e-mail para definir uma nova senha.'}
        </p>

        {!isSupabaseConfigured && (
          <div className="note" style={{ marginBottom: 12 }}>
            Supabase ainda nao configurado. Crie um arquivo <code>.env.local</code> na raiz
            do projeto com <code>VITE_SUPABASE_URL</code> e{' '}
            <code>VITE_SUPABASE_ANON_KEY</code> para ativar autenticacao real.
          </div>
        )}

        <div className="tabs" style={{ marginBottom: 12 }}>
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={'tab ' + (tab === t.id ? 'active' : '')}
              onClick={() => {
                setTab(t.id);
                setMessage(null);
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="auth-form" style={{ display: 'grid', gap: 12 }}>
          {tab === 'signup' && (
            <>
              <label>
                Nome completo
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Como voce quer ser chamado(a)?"
                  required
                />
              </label>
              <label>
                Nome de usuario (sem espacos)
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="ex.: maria.s"
                  required
                />
              </label>
            </>
          )}
          <label>
            E-mail
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="seu@email.com"
              required
            />
          </label>
          {tab !== 'reset' && (
            <label>
              Senha
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimo 6 caracteres"
                minLength={6}
                required
              />
            </label>
          )}

          <button
            type="submit"
            className="primary full"
            disabled={submitting || !isSupabaseConfigured}
          >
            {submitting ? 'Enviando...' : cta}
          </button>

          {message && (
            <div
              className={message.kind === 'error' ? 'auth-message error' : 'auth-message success'}
            >
              {message.kind === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
              <span>{message.text}</span>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
