import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import '../Register.css'

const Register = () => {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [functionRole, setFunctionRole] = useState('membro')
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [success, setSuccess] = useState('')

  const register = async () => {
    setIsLoading(true)
    setError('')
    setSuccess('')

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
        setSuccess('Conta criada! Verifique seu email para confirmar.')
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
    <div className="register-screen">
      <div className="register-card">
        <div className="register-logo">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            <line x1="2" y1="12" x2="22" y2="12" />
            <circle cx="12" cy="12" r="10" />
          </svg>
          <h1>App Igreja</h1>
          <p>Cadastro</p>
        </div>

        {error && <div className="error-banner">{error}</div>}
        {success && <div className="success-banner">{success}</div>}

        <form onSubmit={e => { e.preventDefault(); register() }}>
          <div className="input-group">
            <label>Nome Completo</label>
            <input
              type="text"
              placeholder="Seu nome"
              value={name}
              onChange={e => setName(e.target.value)}
              required
              disabled={isLoading}
            />
          </div>

          <div className="input-group">
            <label>Email</label>
            <input
              type="email"
              placeholder="Seu email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              disabled={isLoading}
            />
          </div>

          <div className="input-group">
            <label>Senha</label>
            <input
              type="password"
              placeholder="Mínimo 6 caracteres"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              disabled={isLoading}
            />
          </div>

          <div className="input-group">
            <label>Função na Igreja</label>
            <select
              value={functionRole}
              onChange={e => setFunctionRole(e.target.value)}
              required
              disabled={isLoading}
            >
              <option value="admin">Administrador</option>
              <option value="pastor">Pastor</option>
              <option value="membro">Membro</option>
              <option value="lider_celula">Líder de Célula</option>
              <option value="presbitero">Presbítero</option>
              <option value="diakono">Diácono</option>
              <option value="visitante">Visitante</option>
            </select>
          </div>

          <button
            type="submit"
            className="btn-register"
            disabled={isLoading}
          >
            {isLoading ? 'Criando conta...' : 'Criar Conta'}
          </button>
        </form>

        <div className="register-links">
          <span>Já tem conta?</span>
          <a href="/login">Fazer Login</a>
        </div>
      </div>
    </div>
  )
}

export default Register