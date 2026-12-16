import { useState, useEffect, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import { Icon } from './Icon'

/* ===== MENU INFERIOR COMPARTILHADO (todas as telas logadas) ===== */

const ALL_ROLES = ['admin', 'pastor', 'presbitero', 'diakono', 'lider_celula', 'membro', 'visitante']

const navItems = [
  { key: 'home', path: '/home', icon: 'home', label: 'Home', requires: ALL_ROLES },
  { key: 'prayer', path: '/prayer', icon: 'prayer', label: 'Oração', requires: ALL_ROLES },
  { key: 'services', path: '/cults', icon: 'calendar', label: 'Cultos', requires: ['admin', 'pastor', 'presbitero', 'diakono', 'membro', 'visitante'] },
  { key: 'cells', path: '/cells', icon: 'grid', label: 'Células', requires: ALL_ROLES },
  { key: 'events', path: '/events', icon: 'event', label: 'Eventos', requires: ALL_ROLES },
  { key: 'studies', path: '/studies', icon: 'cross', label: 'Estudos', requires: ALL_ROLES },
  { key: 'contributions', path: '/contributions', icon: 'money', label: 'Dízimos', requires: ['admin', 'pastor', 'presbitero', 'diakono', 'membro'] },
  { key: 'admin', path: '/admin', icon: 'crown', label: 'Painel Admin', requires: ['admin'] },
  { key: 'announcements', path: '/announcements', icon: 'megaphone', label: 'Informativos', requires: ['admin', 'pastor', 'presbitero', 'diakono', 'lider_celula', 'membro', 'visitante'] },
]

const BottomNav = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const scrollerRef = useRef(null)
  const viewportRef = useRef(null)
  const hoverTimer = useRef(null)
  const hoverDir = useRef(0)

  /* null = carregando; 'none' = sem login */
  const [role, setRole] = useState(null)
  const [perms, setPerms] = useState(null)

  useEffect(() => {
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        setRole('none')
        return
      }
      setRole(user.user_metadata?.function_role || 'membro')
      try {
        const { data: row } = await supabase
          .from('members')
          .select('permissions')
          .eq('email', user.email)
          .maybeSingle()
        setPerms(row?.permissions || null)
      } catch (e) {
        console.error('Error fetching permissions:', e)
      }
    }
    load()
  }, [])

  const isAllowed = (item) => {
    if (item.key === 'home') return true
    if (item.key === 'admin') return role === 'admin'
    if (perms && perms[item.key] !== undefined) return !!perms[item.key]
    return item.requires.includes(role)
  }

  const items = role && role !== 'none'
    ? navItems.filter((item) => item.key !== 'home' && isAllowed(item))
    : []

  /* Tela ativa sempre visível no meio do menu */
  useEffect(() => {
    const el = scrollerRef.current
    if (!el) return
    const active = el.querySelector('.tab-nav.active')
    if (!active) return
    el.scrollTo({
      left: active.offsetLeft - el.clientWidth / 2 + active.offsetWidth / 2,
      behavior: 'smooth',
    })
  }, [location.pathname, items.length])

  /* Hover desktop: encostar o mouse na borda do menu e ele rola sozinho */
  const stopHoverScroll = () => {
    if (hoverTimer.current) {
      clearInterval(hoverTimer.current)
      hoverTimer.current = null
    }
  }

  const startHoverScroll = (dir) => {
    stopHoverScroll()
    const step = () => {
      const el = scrollerRef.current
      if (!el) {
        stopHoverScroll()
        return
      }
      el.scrollLeft += dir * 5
      const atStart = dir < 0 && el.scrollLeft <= 1
      const atEnd = dir > 0 && el.scrollLeft + el.clientWidth >= el.scrollWidth - 1
      if (atStart || atEnd) {
        stopHoverScroll()
        hoverDir.current = 0
      }
    }
    hoverTimer.current = setInterval(step, 16)
    step()
  }

  const onHoverMove = (e) => {
    const el = viewportRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const x = e.clientX - rect.left
    const zone = 48
    let dir = 0
    if (x < zone) dir = -1
    else if (x > rect.width - zone) dir = 1
    if (dir !== hoverDir.current) {
      hoverDir.current = dir
      stopHoverScroll()
      if (dir !== 0) startHoverScroll(dir)
    }
  }

  const onHoverLeave = () => {
    hoverDir.current = 0
    stopHoverScroll()
  }

  useEffect(() => () => stopHoverScroll(), [])

  if (role === null || items.length === 0) return null

  const homeActive = location.pathname === '/home'

  return (
    <nav className="home-tabs" aria-label="Navegação principal">
      <div className="tabs-row">
        {/* Home fixo: nunca sai da tela */}
        <button
          type="button"
          className={homeActive ? 'tab-nav tab-nav--fixed active' : 'tab-nav tab-nav--fixed'}
          onClick={() => navigate('/home')}
          aria-current={homeActive ? 'page' : undefined}
        >
          <Icon name="home" />
          <span>Home</span>
        </button>

        <div
          className="tabs-viewport"
          ref={viewportRef}
          onMouseMove={onHoverMove}
          onMouseLeave={onHoverLeave}
        >
          <div className="tabs-scroller" ref={scrollerRef}>
            {items.map((item) => (
              <button
                key={item.key}
                type="button"
                className={location.pathname === item.path ? 'tab-nav active' : 'tab-nav'}
                onClick={() => navigate(item.path)}
                aria-current={location.pathname === item.path ? 'page' : undefined}
              >
                <Icon name={item.icon} />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </nav>
  )
}

export default BottomNav
