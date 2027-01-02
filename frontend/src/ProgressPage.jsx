import React, { useEffect, useState } from 'react'
import { api } from './api'

export default function ProgressPage({ token, onChallenges }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    let active = true
    setData(null)
    setError('')
    api('/api/progress/me', { token })
      .then(result => { if (active) setData(result) })
      .catch(() => { if (active) setError('Impossible de charger votre progression.') })
    return () => { active = false }
  }, [token, revision])

  return <section>
    <div className="kicker">ESPACE PERSONNEL</div>
    <div className="section-heading"><h1>Ma progression</h1></div>
    {error ? <div className="empty" role="alert"><p>{error}</p><button className="link-button" onClick={() => setRevision(n => n + 1)}>Réessayer</button></div>
      : !data ? <div className="empty">Chargement de la progression…</div>
      : <>
        <div className="cards">
          <article className="card"><h3>Challenges réussis</h3><p>{data.completedCount}</p></article>
          <article className="card"><h3>Points gagnés</h3><p>{data.totalPoints}</p></article>
        </div>
        <div className="section-heading"><h2>Historique des réussites</h2></div>
        {data.challenges.length ? <div className="cards">{data.challenges.map(item =>
          <article className="card" key={item.challengeId}>
            <h3>Challenge #{item.challengeId}</h3>
            <p>{item.points} points · {new Date(item.completedAt).toLocaleDateString('fr-FR')}</p>
          </article>)}</div> : <div className="empty"><p>Aucun challenge validé pour le moment.</p>
            <button className="link-button" onClick={onChallenges}>Explorer les challenges</button></div>}
      </>}
  </section>
}
