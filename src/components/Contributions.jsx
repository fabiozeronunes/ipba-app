import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'
import AppBar from './AppBar'

const statusBadge = {
  confirmado: 'badge-green',
  pendente: 'badge-amber',
  recusado: 'badge-red',
}

const typeBadge = {
  'dízimo': 'badge-blue',
  'oferta': 'badge-green',
  'outro': 'badge-gray',
}

const Contributions = () => {
  const [contributions, setContributions] = useState([])
  const [loading, setLoading] = useState(true)
  const [newContribution, setNewContribution] = useState({
    amount: '',
    type: 'dízimo',
    member_email: '',
  })
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')

  useEffect(() => {
    fetchContributions()
  }, [])

  const fetchContributions = async () => {
    const { data, error } = await supabase
      .from('contributions')
      .select('*, member:members(name)')
      .order('date', { ascending: false })

    setLoading(false)
    if (error) setError(error.message)
    else setContributions(data || [])
  }

  const addContribution = async (e) => {
    e.preventDefault()
    setError('')
    setOk('')

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      setError('Faça login para registrar uma contribuição.')
      return
    }

    const { error } = await supabase
      .from('contributions')
      .insert([{
        ...newContribution,
        amount: Number(newContribution.amount),
        member_id: user.id,
        status: 'pendente',
      }])

    if (error) {
      setError(error.message)
    } else {
      setNewContribution({ amount: '', type: 'dízimo', member_email: '' })
      setOk('Contribuição registrada. Aguardando confirmação.')
      fetchContributions()
    }
  }

  const totalConfirmado = contributions
    .filter((c) => c.status === 'confirmado')
    .reduce((sum, c) => sum + Number(c.amount || 0), 0)

  return (
    <div className="app-shell">
      <AppBar title="Dízimos" />

      <main className="page">
        <div className="page-head">
          <h2 className="page-title">Dízimos e Ofertas</h2>
          <p className="page-sub">Registro e acompanhamento das contribuições</p>
        </div>

        {error && <div className="form-alert" role="alert">{error}</div>}
        {ok && <div className="form-ok" role="status">{ok}</div>}

        <form className="panel" onSubmit={addContribution}>
          <div className="panel-title">Nova contribuição</div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="ct-amount">Valor (R$)</label>
              <input
                id="ct-amount"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                placeholder="0,00"
                value={newContribution.amount}
                onChange={(e) => setNewContribution({ ...newContribution, amount: e.target.value })}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="ct-type">Tipo</label>
              <select
                id="ct-type"
                value={newContribution.type}
                onChange={(e) => setNewContribution({ ...newContribution, type: e.target.value })}
              >
                <option value="dízimo">Dízimo</option>
                <option value="oferta">Oferta</option>
                <option value="outro">Outro</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="ct-email">Email do Membro</label>
            <input
              id="ct-email"
              type="email"
              placeholder="email@exemplo.com"
              value={newContribution.member_email}
              onChange={(e) => setNewContribution({ ...newContribution, member_email: e.target.value })}
            />
          </div>

          <button type="submit" className="btn btn-block">Registrar</button>
        </form>

        <div className="panel">
          <div className="panel-title">
            Registro de Contribuições ({contributions.length}) — Confirmado:{' '}
            {totalConfirmado.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
          </div>

          {loading ? (
            <div className="empty"><h4>Carregando...</h4></div>
          ) : contributions.length === 0 ? (
            <div className="empty">
              <h4>Nenhuma contribuição registrada</h4>
              <p>Use o formulário acima para registrar a primeira.</p>
            </div>
          ) : (
            <div className="list">
              {contributions.map((cont) => (
                <article className="item" key={cont.id}>
                  <div className="item-head">
                    <h4 className="item-title">
                      {Number(cont.amount).toLocaleString('pt-BR', {
                        style: 'currency',
                        currency: 'BRL',
                      })}
                    </h4>
                    <span className={`badge ${statusBadge[cont.status] || 'badge-gray'}`}>
                      {cont.status}
                    </span>
                  </div>
                  <div className="item-meta">
                    <span className={`badge ${typeBadge[cont.type] || 'badge-gray'}`}>
                      {cont.type}
                    </span>
                    <span>Membro: {cont.member?.name || '—'}</span>
                    <span>
                      Data: {cont.date ? new Date(cont.date).toLocaleDateString('pt-BR') : '—'}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

export default Contributions
