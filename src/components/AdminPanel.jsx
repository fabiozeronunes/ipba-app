import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import AppBar from './AppBar'
import { Icon } from './Icon'

/* Administração de todas as telas — clique no ícone e abre a tela */
const tiles = [
  { key: 'prayer', icon: 'prayer', label: 'Oração', desc: 'Pedidos de oração', path: '/admin/prayer' },
  { key: 'services', icon: 'calendar', label: 'Cultos', desc: 'Cultos e vídeos', path: '/admin/cults' },
  { key: 'events', icon: 'event', label: 'Eventos', desc: 'Criar, editar e excluir', path: '/admin/events' },
  { key: 'studies', icon: 'cross', label: 'Estudos', desc: 'Estudos bíblicos e vídeos', path: '/admin/studies' },
  { key: 'verses', icon: 'cross', label: 'Versículo', desc: 'Versículo do dia na Home', path: '/admin/verses' },
  { key: 'cells', icon: 'grid', label: 'Células', desc: 'Grupos e líderes', path: '/admin/cells' },
  { key: 'contributions', icon: 'money', label: 'Dízimos', desc: 'Ofertas e contribuições', path: '/contributions' },
  { key: 'announcements', icon: 'megaphone', label: 'Informativos', desc: 'Publicar e enviar push', path: '/admin/announcements' },
  { key: 'profile', icon: 'user', label: 'Meu Perfil', desc: 'Dados, email e senha', path: '/profile' },
  { key: 'members', icon: 'users', label: 'Membros', desc: 'Cadastro e gerenciamento de membros', path: '/members' },
]

const AdminPanel = () => {
  const navigate = useNavigate()
  const [allowed, setAllowed] = useState(false)

  useEffect(() => {
    const check = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user || user.user_metadata?.function_role !== 'admin') {
        navigate('/home')
        return
      }
      setAllowed(true)
    }
    check()
  }, [navigate])

  if (!allowed) {
    return (
      <div className="app-shell">
        <main className="page">
          <div className="empty">
            <h4>Verificando acesso...</h4>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="app-shell">
      <AppBar title="Painel Admin" />

      <main className="page">
        <div className="page-head">
          <h2 className="page-title">Painel de Controle</h2>
          <p className="page-sub">Toque no ícone para administrar cada área</p>
        </div>

        <div className="admin-grid">
          {tiles.map((tile) => (
            <button
              key={tile.key}
              type="button"
              className="admin-tile"
              onClick={() => navigate(tile.path)}
            >
              <span className="admin-tile-icon">
                <Icon name={tile.icon} />
              </span>
              <span className="admin-tile-label">{tile.label}</span>
              <span className="admin-tile-desc">{tile.desc}</span>
            </button>
          ))}
        </div>
      </main>
    </div>
  )
}

export default AdminPanel