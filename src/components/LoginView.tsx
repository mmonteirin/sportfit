import { useState, type FormEvent } from "react";
import { addAudit, getProfileName, uid } from "../domain";
import type { Database, Usuario } from "../types";
import { Icon } from "./Icons";

export interface AuthSession {
  userId: string;
  nome: string;
  email: string;
  perfilId: string;
  entidadeId: string; // "" for global
}

interface LoginViewProps {
  db: Database;
  setDb: (updater: (prev: Database) => Database) => void;
  onLogin: (session: AuthSession) => void;
  onBackToPortal: () => void;
}

export function LoginView({ db, setDb, onLogin, onBackToPortal }: LoginViewProps) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nome, setNome] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotSent, setForgotSent] = useState(false);
  const [busy, setBusy] = useState(false);

  function signInAsUser(user: Usuario) {
    const session: AuthSession = {
      userId: user.id,
      nome: user.nome,
      email: user.email,
      perfilId: user.perfilId,
      entidadeId: user.entidadeIds.length === 1 ? user.entidadeIds[0] : "",
    };
    setDb((prev) => ({
      ...prev,
      usuarios: prev.usuarios.map((u) =>
        u.id === user.id ? { ...u, ultimoAcesso: new Date().toISOString() } : u
      ),
      historico: addAudit(prev, {
        usuario: user.nome,
        entidadeId: session.entidadeId || undefined,
        modulo: "Acesso",
        acao: "Edição",
        resumo: `Login realizado por ${user.nome} (${getProfileName(prev, user.perfilId)}).`,
      }),
    }));
    onLogin(session);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim() || password.length < 4) {
      setError("Informe um e-mail válido e senha (mínimo 4 caracteres neste protótipo).");
      return;
    }

    setBusy(true);
    window.setTimeout(() => {
      if (mode === "login") {
        const found = db.usuarios.find(
          (u) => u.email.toLocaleLowerCase("pt-BR") === email.trim().toLocaleLowerCase("pt-BR")
        );
        if (found) {
          if (found.situacao === "Bloqueado") {
            setError("Esta conta está bloqueada. Procure o administrador da plataforma.");
            setBusy(false);
            return;
          }
          signInAsUser(found);
          return;
        }
        // Demo fallback: allow signing in cleanly as platform admin
        const fallbackUser: Usuario = {
          id: uid("usr"),
          nome: email.split("@")[0].replace(/[._-]/g, " "),
          email: email.trim(),
          perfilId: "perfil-admin",
          entidadeIds: [],
          ultimoAcesso: new Date().toISOString(),
          situacao: "Ativo",
        };
        setDb((prev) => ({ ...prev, usuarios: [fallbackUser, ...prev.usuarios] }));
        signInAsUser(fallbackUser);
      } else {
        if (!nome.trim()) {
          setError("Informe seu nome completo.");
          setBusy(false);
          return;
        }
        const exists = db.usuarios.some(
          (u) => u.email.toLocaleLowerCase("pt-BR") === email.trim().toLocaleLowerCase("pt-BR")
        );
        if (exists) {
          setError("Já existe uma conta cadastrada com este e-mail.");
          setBusy(false);
          return;
        }
        const created: Usuario = {
          id: uid("usr"),
          nome: nome.trim(),
          email: email.trim(),
          perfilId: "perfil-entidade",
          entidadeIds: [],
          ultimoAcesso: new Date().toISOString(),
          situacao: "Ativo",
        };
        setDb((prev) => ({
          ...prev,
          usuarios: [created, ...prev.usuarios],
          historico: addAudit(prev, {
            usuario: created.nome,
            modulo: "Usuários",
            acao: "Criação",
            resumo: `Nova conta criada via tela de acesso: ${created.email}.`,
          }),
        }));
        signInAsUser(created);
      }
      setBusy(false);
    }, 220);
  }

  function handleForgot(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!forgotEmail.trim()) return;
    setForgotSent(true);
  }

  function handleGoogleDemo() {
    const admin = db.usuarios.find((u) => u.perfilId === "perfil-admin") || db.usuarios[0];
    if (admin) {
      signInAsUser(admin);
      return;
    }
    onLogin({
      userId: "demo-google",
      nome: "Admin Plataforma",
      email: "admin@sportfit.com.br",
      perfilId: "perfil-admin",
      entidadeId: "",
    });
  }

  return (
    <div className="login-page">
      <div className="login-glow login-glow-blue" />
      <div className="login-glow login-glow-green" />

      <div className="login-shell">
        <button type="button" className="login-back" onClick={onBackToPortal}>
          ← Voltar ao portal público
        </button>

        <div className="login-card">
          <button type="button" className="login-brand" onClick={onBackToPortal}>
            <div className="login-brand-mark">
              <img src="/sportfit-symbol.png" alt="" />
            </div>
            <div>
              <span className="login-brand-eyebrow">PAINEL ADMINISTRATIVO</span>
              <span className="login-brand-title">
                SPORT<span>FIT</span>
              </span>
            </div>
          </button>

          <h1 className="login-title">
            {forgotMode
              ? "Recuperar acesso"
              : mode === "login"
                ? "Acessar o painel"
                : "Criar conta"}
          </h1>
          <p className="login-subtitle">
            {forgotMode
              ? "Informe seu e-mail para receber o link de redefinição de senha."
              : mode === "login"
                ? "Entre com sua conta para gerir entidades, atletas, eventos, circuitos e financeiro."
                : "Crie sua conta para solicitar acesso ou administrar sua entidade no Sportfit."}
          </p>

          {!forgotMode && (
            <>
              <button
                type="button"
                className="login-google-btn"
                onClick={handleGoogleDemo}
                disabled={busy}
              >
                <GoogleIcon />
                Continuar com Google
              </button>

              <div className="login-divider">
                <span />
                <small>ou</small>
                <span />
              </div>
            </>
          )}

          {forgotMode ? (
            <div className="login-form">
              {forgotSent ? (
                <div className="login-alert-success">
                  E-mail enviado! Verifique sua caixa de entrada para redefinir sua senha.
                </div>
              ) : (
                <form onSubmit={handleForgot} className="login-form">
                  <div className="field">
                    <label htmlFor="forgot-email">Seu e-mail</label>
                    <input
                      id="forgot-email"
                      type="email"
                      required
                      placeholder="voce@entidade.org.br"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="login-submit">
                    Enviar link de redefinição
                  </button>
                </form>
              )}
              <button
                type="button"
                className="login-link-muted"
                onClick={() => {
                  setForgotMode(false);
                  setForgotSent(false);
                  setError(null);
                }}
              >
                Voltar ao login
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="login-form">
              {mode === "signup" && (
                <div className="field">
                  <label htmlFor="signup-name">Nome completo</label>
                  <input
                    id="signup-name"
                    required
                    placeholder="Seu nome"
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                  />
                </div>
              )}

              <div className="field">
                <label htmlFor="login-email">E-mail</label>
                <input
                  id="login-email"
                  type="email"
                  required
                  placeholder="admin@sportfit.com.br"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="login-password">Senha</label>
                <input
                  id="login-password"
                  type="password"
                  required
                  minLength={4}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              {error && <div className="login-alert-error">{error}</div>}

              <button type="submit" className="login-submit" disabled={busy}>
                {busy ? "Aguarde..." : mode === "login" ? "Entrar no painel" : "Criar conta"}
              </button>
            </form>
          )}

          {!forgotMode && (
            <div className="login-links">
              {mode === "login" && (
                <button
                  type="button"
                  className="login-link-muted"
                  onClick={() => {
                    setForgotMode(true);
                    setForgotEmail(email);
                    setError(null);
                  }}
                >
                  Esqueceu a senha?
                </button>
              )}
              <button
                type="button"
                className="login-link-muted"
                onClick={() => {
                  setMode(mode === "login" ? "signup" : "login");
                  setError(null);
                }}
              >
                {mode === "login" ? "Não tem conta? Cadastrar" : "Já tem conta? Entrar"}
              </button>
            </div>
          )}

          {/* Acesso rápido para demonstração */}
          {db.usuarios.length > 0 && !forgotMode && (
            <div className="login-demo-box">
              <div className="login-demo-title">
                <Icon name="shield" size={14} /> Acesso rápido (demonstração)
              </div>
              <div className="login-demo-list">
                {db.usuarios.slice(0, 3).map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    className="login-demo-btn"
                    onClick={() => signInAsUser(u)}
                  >
                    <strong>{u.nome}</strong>
                    <span>{getProfileName(db, u.perfilId)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.875 2.684-6.615z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.258c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"
      />
      <path
        fill="#FBBC05"
        d="M3.964 10.707A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.707V4.961H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.039l3.007-2.332z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.961L3.964 7.293C4.672 5.163 6.656 3.58 9 3.58z"
      />
    </svg>
  );
}
