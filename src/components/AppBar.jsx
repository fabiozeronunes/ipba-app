import { useNavigate } from 'react-router-dom'
import { supabase } from '../supabaseClient'

const AppBar = ({ title }) => {
  const navigate = useNavigate()

  const signOut = async () => {
    await supabase.auth.signOut()
    navigate('/')
  }

  /* Volta pra onde veio (Painel Admin, Home...) — sem histórico, cai na Home */
  const goBack = () => {
    if (window.history.length > 1) navigate(-1)
    else navigate('/home')
  }

  return (
    <header className="appbar">
      <div className="appbar-inner">
        <div className="brand">
          <button
            type="button"
            className="appbar-back"
            onClick={goBack}
            aria-label="Voltar"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5" />
              <path d="M12 19l-7-7 7-7" />
            </svg>
          </button>
          {title && <span className="brand-sub">{title}</span>}
        </div>

        <button type="button" className="btn btn-ghost" onClick={signOut}>
          Sair
        </button>
      </div>
    </header>
  )
}

export default AppBar
