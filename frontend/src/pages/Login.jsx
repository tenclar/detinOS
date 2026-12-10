import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Lock, User, Monitor, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import './Login.css';

export default function Login() {
  const [loginInput, setLoginInput] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const { login, isAuthenticated, loading } = useAuth();

  if (!loading && isAuthenticated) {
    const redirectTo = location.state?.from?.pathname || '/dashboard';
    return <Navigate to={redirectTo} replace />;
  }

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      await login(loginInput, password, rememberMe);
      const redirectTo = location.state?.from?.pathname || '/dashboard';
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err?.message || 'Não foi possível autenticar. Verifique suas credenciais.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-left">
        <div className="login-branding">
          <Monitor size={48} className="branding-icon" />
          <h1>OCA Helpdesk</h1>
          <p>Sistema Central de Suporte e Atendimento de TI</p>
        </div>
      </div>

      <div className="login-right">
        <div className="login-card glass-panel">
          <h2>Bem-vindo de volta</h2>
          <p className="login-subtitle">Acesse com suas credenciais institucionais</p>

          {error && (
            <div className="login-error" role="alert">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="login-form">
            <div className="form-group">
              <label htmlFor="login-input">Usuário ou E-mail</label>
              <div className="input-with-icon">
                <User className="input-icon" size={20} />
                <input
                  id="login-input"
                  type="text"
                  className="input-field"
                  placeholder="Ex: admin ou joao.silva"
                  value={loginInput}
                  onChange={(e) => setLoginInput(e.target.value)}
                  autoComplete="username"
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="password-input">Senha</label>
              <div className="input-with-icon">
                <Lock className="input-icon" size={20} />
                <input
                  id="password-input"
                  type="password"
                  className="input-field"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
              </div>
            </div>

            <div className="form-options">
              <label className="remember-me">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                Lembrar-me
              </label>
              <span className="forgot-password-hint">Esqueceu a senha? Contate a DTI</span>
            </div>

            <button type="submit" className="btn-primary login-btn" disabled={submitting}>
              {submitting ? 'Autenticando...' : 'Entrar no Sistema'}
            </button>
          </form>

          <div className="login-footer">
            <p>Precisa de ajuda para acessar? Procure o administrador da DTI.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
