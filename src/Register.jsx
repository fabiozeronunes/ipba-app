import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import '../Login.css'

const Register = () => {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [functionRole, setFunctionRole] = useState('membro')
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const recoverPassword = async () => {
    setError('')
    setNotice'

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

  const register = async () => {
    setIsLoading(true)
    setError('')
    setNotice'

    try {
      const { error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            function_role: functionRole,
            name: name,
          },
        },
      })

      if (signUpError) {
        if (signUpError.message.includes('rate limit')) {
          setError('Muitas tentativas. Aguarde 35 segundos.')
        } else if (signUpError.message.includes('already registered')) {
          setError('Este email já está cadastrado. Tente fazer login.')
        } else {
          setError(signUpError.message)
        }
      } else {
        setNotice('Conta criada! Verifique seu email para confirmar.')
        setTimeout(() => {
          navigate('/login')
        }, 2000)
      }
    } catch (err) {
      setError('Erro de conexão. Tente novamente.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="login-screen">
      <main className="login-card">
        <div className="login-brand">
          <div className="login-logo">
            <img
              src="/logo.png"
              alt="Igreja Presbiteriana de Aquárius"
              className="brand-logo"
            />
          </div>
        </div>

        <form onSubmit={register} noValidate>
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
            <label className="login-label" htmlFor="register-name">Nome Completo</label>
            <div className="login-input-wrap">
              <input
                id="register-name"
                className="login-input"
                type="text"
                autoComplete="name"
                placeholder="Seu nome"
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-invalid={error ? 'true' : undefined}
                required
                disabled={isLoading}
              />
            </div>
          </div>

          <div className="login-field">
            <label className="login-label" htmlFor="register-email">Email</label>
            <div className="login-input-wrap">
              <input
                id="register-email"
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
            <label className="login-label" htmlFor="register-password">Senha</label>
            <div className="login-input-wrap">
              <input
                id="register-password"
                className="login-input"
                type="password"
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
            {isLoading && <span className="login-btn-spin" aria-hidden="true" />}Criando conta...
          </button>

          <div className="login-row">
            <Link className="login-link" to="/login">Já tem conta? Fazer Login</Link>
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
      </main>
    </div>
  )
}

export default Register