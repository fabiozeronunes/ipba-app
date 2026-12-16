import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import '../Login.css'

const Login = () => {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const navigate = useNavigate()

  const recoverPassword = async () => {
    setError('')
    setNotice('')

    if (!email) {
      setError('Informe seu email para recuperar a senha.')
      return
    }

    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email)
    if (resetError) {
      setError('Não foi possível enviar o email. Tente novamente.')
    } else {
      setNotice('Email de redefinição enviado. Verifique sua caixa de entrada.')
    }
  }

  const login = async (e) => {
    e.preventDefault()
    setIsLoading(true)
    setError('')
    setNotice('')

    try {
      const { data, error: loginError } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (loginError) {
        const msg = loginError.message || ''
        if (msg.includes('rate limit')) {
          setError('Muitas tentativas. Aguarde 35 segundos.')
        } else if (msg.includes('Invalid login credentials') || msg.includes('invalid')) {
          setError('Email ou senha inválidos. Se não tem conta, cadastre-se.')
        } else if (msg.includes('Email not confirmed')) {
          setError('Email não confirmado. Verifique sua caixa de entrada e clique no link de confirmação.')
        } else if (msg.includes('Failed to fetch') || msg.includes('NetworkError')) {
          setError('Sem conexão com o servidor. Verifique sua internet.')
        } else {
          setError(msg)
        }
        return
      }

      const userRole = data.user?.user_metadata?.function_role || 'membro'
      if (userRole === 'admin') {
        navigate('/home?role=admin')
      } else if (userRole === 'pastor') {
        navigate('/home?role=pastor')
      } else {
        navigate('/home?role=membro')
      }
    } catch (err) {
      console.error('Login error:', err)
      setError('Erro de conexão: ' + (err?.message || 'tente novamente'))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="login-screen">
      <main className="login-card">
        <div className="login-brand">
          <div className="login-logo">
            <img src="/logo.png" alt="Igreja Presbiteriana de Aquárius" />
          </div>
        </div>

        <form onSubmit={login} noValidate>
          {error && (
            <div className="login-error" role="alert">
              {error}
            </div>
          )}
          {notice && (
            <div className="login-notice" role="status">
              {notice}
            </div>
          )}

          <div className="login-field">
            <label className="login-label" htmlFor="login-email">Email</label>
            <div className="login-input-wrap">
              <input
                id="login-email"
                className="login-input"
                type="email"
                autoComplete="email"
                placeholder="seuemail@exemplo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={error ? 'true' : undefined}
                required
                disabled={isLoading}
              />
            </div>
          </div>

          <div className="login-field">
            <label className="login-label" htmlFor="login-password">Senha</label>
            <div className="login-input-wrap">
              <input
                id="login-password"
                className="login-input"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Sua senha"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={error ? 'true' : undefined}
                required
                disabled={isLoading}
              />
              <button
                type="button"
                className="login-reveal"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                tabIndex={0}
              >
                {showPassword ? (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                    <path d="M1 1l22 22" />
                    <path d="M9.9 9.9a3 3 0 1 0 4.2 4.2" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          <button type="submit" className="login-btn" disabled={isLoading}>
            {isLoading && <span className="login-btn-spin" aria-hidden="true" />}
            {isLoading ? 'Entrando...' : 'Entrar'}
          </button>

          <div className="login-row">
            <Link className="login-link" to="/register">Criar conta</Link>
            <button type="button" className="login-link login-linkbtn" onClick={recoverPassword} disabled={isLoading}>
              Esqueci minha senha
            </button>
          </div>
        </form>

        <div className="login-footer">
          <span>Não tem conta?</span>
          <Link className="login-link" to="/register">Cadastre-se</Link>
          <p className="login-copy">© {new Date().getFullYear()} Igreja Presbiteriana</p>
        </div>

        {/* ===== LOGIN GOOGLE ===== */}
        <div className="login-google" style={{ marginTop: 16, textAlign: 'center' }}>
          <button
            type="button"
            className="login-google-btn"
            aria-label="Login com Google"
            onClick={async () => {
              try {
                const { error } = await supabase.auth.signInWithOAuth({
                  provider: 'google',
                  options: {
                    queryParams: {
                      // O role será 'membro' por padrão para novos usuários via Google
                      // Se já tem conta ligada, o supabase conecta ao existente
                    },
                    scoper: 'openid email profile',
                  },
                })
                if (error) {
                  const msg = error.message || ''
                  if (msg.includes('rate limit')) {
                    setError('Muitas tentativas. Aguarde alguns minutos.')
                  } else {
                    setError('Erro no login com Google: ' + msg)
                  }
                }
              } catch (err) {
                console.error('Google login error:', err)
                setError('Erro ao tentar login com Google. Tente novamente.')
              }
            }}
            disabled={isLoading}
          >
            {isLoading && <span className="login-btn-spin" aria-hidden="true" />}</button>
        </div>
      </main>
    </div>
  )
}

export default Login
