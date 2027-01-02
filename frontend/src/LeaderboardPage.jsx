import React, { useEffect, useState } from 'react'
import { Trophy } from 'lucide-react'
import { api } from './api'
import './leaderboard.css'

export default function LeaderboardPage({ token }) {
  const [period, setPeriod] = useState('all')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    setData(null); setError('')
    api('/api/leaderboard?period=' + period, { token })
      .then(result => { if (active) setData(result) })
      .catch(() => { if (active) setError('Classement temporairement indisponible.') })
    return () => { active = false }
  }, [period, token])
  return <section className="leaderboard-page">
    <div className="kicker">COMPÉTITION</div>
    <h1>Classement des joueurs</h1>
    <p>Comparez les points gagnés sur les challenges.</p>
    <div className="period-tabs" aria-label="Période">
      {[['all', 'Général'], ['weekly', 'Semaine'], ['monthly', 'Mois']].map(([value, label]) =>
        <button key={value} aria-pressed={period === value} onClick={() => setPeriod(value)}>{label}</button>)}
    </div>
    {error ? <p role="alert">{error}</p> : !data ? <p>Chargement…</p> : <>
      <div className="rank-summary"><Trophy size={22}/> Votre rang {data.myRank ? '#' + data.myRank : '—'} · {data.myPoints} points</div>
      {data.entries.length ? <table className="rank-table"><thead><tr><th>Rang</th><th>Joueur</th><th>Points</th></tr></thead>
        <tbody>{data.entries.map(row => <tr key={row.userId}><td>#{row.rank}</td><td>{row.username}</td><td>{row.points}</td></tr>)}</tbody>
      </table> : <div className="empty">Aucune réussite pour cette période.</div>}
    </>}
  </section>
}
