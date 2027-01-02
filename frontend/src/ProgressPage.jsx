import React, { useEffect, useState } from 'react'
import { Award, BookOpen, CheckCircle2, ChevronRight, Target, Zap } from 'lucide-react'
import { api } from './api'
import './progress.css'

export default function ProgressPage({ token, onChallenges }) {
  const [data, setData] = useState(null)
  const [catalog, setCatalog] = useState([])
  const [submissions, setSubmissions] = useState([])
  const [historyError, setHistoryError] = useState('')
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    let active = true
    setData(null); setError('')
    api('/api/progress/me', { token })
      .then(result => { if (active) setData(result) })
      .catch(() => { if (active) setError('Impossible de charger votre progression.') })
    api('/api/challenges').then(result => { if (active && Array.isArray(result)) setCatalog(result) }).catch(() => {})
    api('/api/submissions/me', { token }).then(result => { if (active) setSubmissions(result) })
      .catch(() => { if (active) setHistoryError('Historique indisponible.') })
    return () => { active = false }
  }, [token, revision])

  const percentage = data && catalog.length ? Math.min(100, Math.round(data.completedCount / catalog.length * 100)) : 0
  const byId = Object.fromEntries(catalog.map(item => [item.id, item]))

  return <section className="progress-page">
    <div className="progress-hero">
      <div>
        <div className="progress-eyebrow"><Target size={16}/> ESPACE PERSONNEL</div>
        <h1>Ma progression</h1>
        <p>Retrouvez vos réussites et suivez votre parcours de pratique.</p>
        <button className="progress-explore" onClick={onChallenges}><BookOpen size={17}/> Explorer les challenges <ChevronRight size={16}/></button>
      </div>
      <div className="progress-emblem" aria-hidden="true"><Award size={58}/></div>
    </div>
    {error ? <div className="empty" role="alert"><p>{error}</p><button className="link-button" onClick={() => setRevision(n => n + 1)}>Réessayer</button></div>
      : !data ? <div className="empty">Chargement de la progression…</div>
      : <>
        <div className="progress-stats">
          <article><span className="stat-icon"><CheckCircle2 size={22}/></span><div><small>Challenges réussis</small><strong>{data.completedCount}</strong></div></article>
          <article><span className="stat-icon gold"><Zap size={22}/></span><div><small>Points gagnés</small><strong>{data.totalPoints}</strong></div></article>
          <article><span className="stat-icon purple"><Target size={22}/></span><div><small>Catalogue complété</small><strong>{catalog.length ? percentage + '%' : '—'}</strong></div></article>
        </div>
        <div className="progress-meter">
          <div><strong>Niveau {data.level}</strong><span>{data.levelProgress} / 100 XP</span></div>
          <progress value={data.levelProgress} max="100" aria-label="Progression du niveau"/>
          <p>Série actuelle · {data.streak} jour(s)</p>
          <p>Badges · {data.badges?.length ? data.badges.join(' · ') : 'Aucun badge pour le moment'}</p>
        </div>
        {catalog.length > 0 && <div className="progress-meter">
          <div><strong>Avancement du catalogue</strong><span>{data.completedCount} / {catalog.length}</span></div>
          <progress value={percentage} max="100" aria-label="Avancement du catalogue"/>
        </div>}
        <div className="progress-history">
          <div className="progress-history-heading"><div><div className="kicker">HISTORIQUE</div><h2>Challenges réussis</h2></div></div>
          {data.challenges.length ? <div className="history-list">{data.challenges.map(item =>
            <article key={item.challengeId}>
              <span className="history-icon"><CheckCircle2 size={20}/></span>
              <div><h3>{byId[item.challengeId]?.title || 'Challenge #' + item.challengeId}</h3>
                <small>{new Date(item.completedAt).toLocaleDateString('fr-FR')}{byId[item.challengeId]?.difficulty ? ' · ' + byId[item.challengeId].difficulty : ''}{item.hintPenalty ? ' · indice −' + item.hintPenalty + ' pts' : ''}</small>
              </div>
              <strong>+{item.points} pts</strong>
            </article>)}</div> : <div className="empty"><p>Aucun challenge validé pour le moment.</p>
              <button className="link-button" onClick={onChallenges}>Explorer les challenges</button></div>}
        </div>
        <div className="progress-history">
          <div className="progress-history-heading"><div><div className="kicker">ÉVALUATIONS</div><h2>Dernières soumissions</h2></div></div>
          {historyError ? <p role="alert">{historyError}</p> : submissions.length ? <div className="history-list">
            {submissions.map(item => <article key={item.id}><div><h3>{item.title}</h3>
              <small>{item.language} · {new Date(item.submittedAt).toLocaleDateString('fr-FR')}</small></div>
              <strong>{item.verdict}</strong></article>)}
          </div> : <p>Aucune soumission enregistrée.</p>}
        </div>
      </>}
  </section>
}
