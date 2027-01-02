import React, { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowDownRight, ArrowRight, BookOpen, Braces, Check, ChevronRight, Code2, Layers3, LogOut, Pencil, Plus, Search, Sparkles, Trash2, X, Zap } from 'lucide-react'
import { api } from './api'
const Solver = React.lazy(() => import('./Solver'))
import LearningLab from './LearningLab'
import ProgressPage from './ProgressPage'
import LeaderboardPage from './LeaderboardPage'
import './style.css'

const blank = { title: '', description: '', theme: '', difficulty: 'FACILE', points: 10, examples: '', constraints: '' }

function Illustration() {
  return <svg className="illustration" viewBox="0 0 350 230" aria-hidden="true">
    <defs>
      <linearGradient id="panel" x2="1" y2="1"><stop stopColor="#6855db"/><stop offset="1" stopColor="#383079"/></linearGradient>
      <linearGradient id="tile" x2="1" y2="1"><stop stopColor="#ffba77"/><stop offset="1" stopColor="#f17761"/></linearGradient>
    </defs>
    <g fill="none" stroke="#a899ff" opacity=".35"><path d="M12 165 170 90 337 166M26 183 173 112 321 185M48 200 175 134 300 201"/><path d="m50 148 130 65m-91-85 133 65m-93-83 133 64m-94-81 133 63"/></g>
    <g transform="translate(72 35) rotate(-8 95 70)">
      <rect x="7" y="10" width="192" height="131" rx="13" fill="#292358" opacity=".65"/>
      <rect width="192" height="131" rx="13" fill="url(#panel)" stroke="#b4a5ff" strokeWidth="1.5"/>
      <path d="M0 28h192" stroke="#a595f8" opacity=".65"/>
      <g fill="#ffbd88"><circle cx="15" cy="14" r="3"/><circle cx="26" cy="14" r="3" opacity=".7"/><circle cx="37" cy="14" r="3" opacity=".45"/></g>
      <path d="m62 55-15 14 15 14m59-28 15 14-15 14m-23-35-13 43" fill="none" stroke="#f8e8da" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M33 105h39m9 0h22m9 0h34" stroke="#b8aafa" strokeWidth="4" strokeLinecap="round" opacity=".7"/>
    </g>
    <g transform="translate(245 114) rotate(12)"><rect x="3" y="7" width="51" height="51" rx="12" fill="#bb5360"/><rect width="51" height="51" rx="12" fill="url(#tile)"/><path d="m28 9-13 20h11l-3 13 15-23H26z" fill="#fff3df"/></g>
    <g fill="#ffc28b"><path d="m275 28 3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/><circle cx="43" cy="87" r="3"/></g>
  </svg>
}

function App() {
  const [token, setToken] = useState(() => sessionStorage.getItem('aq-token') || '')
  const [user, setUser] = useState(null)
  const [page, setPage] = useState('overview')
  const [modal, setModal] = useState('')
  const [selected, setSelected] = useState(null)
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [search, setSearch] = useState('')
  const [difficulty, setDifficulty] = useState('')
  const [revision, setRevision] = useState(0)
  const [loginOpen, setLoginOpen] = useState(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    api('/api/challenges').then(data => { if (active) setItems(Array.isArray(data) ? data : []) })
      .catch(() => { if (active) setError('Impossible de joindre le service des challenges. Vérifiez que le backend est démarré.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [revision])

  useEffect(() => {
    let active = true
    if (!token) { setUser(null); return }
    api('/api/users/me', { token }).then(data => { if (active) setUser(data) })
      .catch(() => { if (active) { sessionStorage.removeItem('aq-token'); setToken(''); setUser(null) } })
    return () => { active = false }
  }, [token])

  const filtered = useMemo(() => items.filter(item =>
    (!difficulty || item.difficulty === difficulty) &&
    [item.title, item.theme, item.description].some(value => (value || '').toLowerCase().includes(search.toLowerCase()))
  ), [items, search, difficulty])

  function openModal(kind, item = null) { setSelected(item); setFormError(''); setModal(kind) }
  function navigate(next) { setPage(next); setLoginOpen(false); setFormError(''); setSearch(''); setDifficulty('') }
  function logout() { sessionStorage.removeItem('aq-token'); setToken(''); setUser(null); navigate('overview') }

  async function submit(event, kind = modal) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    setBusy(true); setFormError('')
    try {
      if (kind === 'login' || kind === 'register') {
        if (kind === 'register') await api('/api/auth/register', { method: 'POST', body: fields })
        const auth = await api('/api/auth/login', { method: 'POST', body: { email: fields.email, password: fields.password } })
        sessionStorage.setItem('aq-token', auth.accessToken); setToken(auth.accessToken)
        setLoginOpen(false); if (kind === 'register') setPage('overview')
      } else if (kind === 'profile') {
        setUser(await api('/api/users/me', { method: 'PUT', token, body: fields }))
      } else if (kind === 'edit') {
        await api(selected ? `/api/challenges/${selected.id}` : '/api/challenges', {
          method: selected ? 'PUT' : 'POST', token, body: { ...fields, points: Number(fields.points) },
        })
        setRevision(n => n + 1)
      } else if (kind === 'delete') {
        await api(`/api/challenges/${selected.id}`, { method: 'DELETE', token })
        setRevision(n => n + 1)
      }
      setModal('')
    } catch (err) { setFormError(err.message || 'Une erreur est survenue.') }
    finally { setBusy(false) }
  }

  const displayed = page === 'overview' ? filtered.slice(0, 3) : filtered

  return <div className="app">
    <main className="main">
      <header className="topbar">
        <button className="brand" onClick={() => navigate('overview')}><span className="brand-mark"><Code2 size={25}/></span><span>Algo<span className="brand-accent">Quest</span></span></button>
        <nav className="topnav">
          <button className={page === 'overview' ? 'current' : ''} onClick={() => navigate('overview')}>Accueil</button>
          <button className={['challenges', 'solve'].includes(page) ? 'current' : ''} onClick={() => navigate('challenges')}>Challenges</button>
          <button className={page === 'learning' ? 'current' : ''} onClick={() => navigate('learning')}>Apprentissage</button>
          {user && <button className={page === 'progress' ? 'current' : ''} onClick={() => navigate('progress')}>Progression</button>}
          {user && <button className={page === 'leaderboard' ? 'current' : ''} onClick={() => navigate('leaderboard')}>Classement</button>}
          {user?.role === 'ADMIN' && <button className={page === 'admin' ? 'current' : ''} onClick={() => navigate('admin')}>Administration</button>}
        </nav>
        <div className="account">{user ? <><button className="account-name" onClick={() => navigate('profile')}><span className="avatar">{user.username?.[0]?.toUpperCase()}</span>{user.username}</button><button className="icon-button" onClick={logout} aria-label="Déconnexion"><LogOut size={19}/></button></> :
          <><div className="login-wrap"><button className="text-button" aria-expanded={loginOpen} onClick={() => { setLoginOpen(!loginOpen); setFormError('') }}>Connexion <ChevronRight className="down" size={15}/></button>
            {loginOpen && <div className="login-dropdown"><h3>Connexion</h3><form onSubmit={e => submit(e, 'login')}>
              <label>Email<input name="email" type="email" autoComplete="email" required/></label>
              <label>Mot de passe<input name="password" type="password" autoComplete="current-password" required/></label>
              {formError && <p className="form-error" role="alert">{formError}</p>}
              <button className="primary" disabled={busy}>{busy ? 'Connexion…' : 'Se connecter'}</button>
            </form></div>}</div><button className="primary small" onClick={() => navigate('register')}>Créer un compte <ArrowRight size={16}/></button></>}</div>
      </header>
      <div className="content">
        {page === 'progress' && user && <ProgressPage token={token} onChallenges={() => navigate('challenges')}/>}
        {page === 'leaderboard' && user && <LeaderboardPage token={token}/>}
        {page === 'learning' && <LearningLab/>}
        {page === 'register' && <section className="register-page">
          <div className="register-intro"><div className="eyebrow"><Sparkles size={15}/> ALGOQUEST</div><h1>Créez votre compte</h1><p>Rejoignez la plateforme pour explorer les challenges et pratiquer l’algorithmique.</p><Illustration/></div>
          <div className="register-form"><h2>Inscription</h2><p>Renseignez vos informations pour commencer.</p>
            <form onSubmit={e => submit(e, 'register')}>
              <label>Email<input name="email" type="email" required autoComplete="email"/></label>
              <label>Nom d’utilisateur<input name="username" required pattern="[a-zA-Z0-9_]{3,50}" autoComplete="username"/><small>3 à 50 lettres, chiffres ou underscores.</small></label>
              <label>Mot de passe<input name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password"/><small>8 caractères minimum.</small></label>
              {formError && <p className="form-error" role="alert">{formError}</p>}
              <button className="primary" disabled={busy}>{busy ? 'Création…' : 'Créer mon compte'} <ArrowRight size={16}/></button>
            </form>
            <button className="link-button" onClick={() => { navigate('overview'); setLoginOpen(true) }}>Déjà un compte ? Se connecter</button>
          </div>
        </section>}
        {page === 'solve' && selected && <React.Suspense fallback={<div className="empty">Chargement de l’éditeur…</div>}><Solver key={selected.id} challenge={selected} token={token} onBack={() => navigate('challenges')}/></React.Suspense>}
        {page === 'overview' && <>
          <section className="hero">
            <div className="hero-copy"><div className="eyebrow"><Sparkles size={15}/> ESPACE D’APPRENTISSAGE</div>
              <h1>Bienvenue sur <span>AlgoQuest</span></h1>
              <p>Explorez les challenges d’algorithmique, développez vos compétences et progressez à votre rythme.</p>
              <button className="hero-button" onClick={() => navigate('challenges')}>Explorer les challenges <ArrowRight size={18}/></button>
            </div><Illustration/>
          </section>
          <div className="section-heading"><div><div className="kicker">VOTRE PARCOURS</div><h2>Challenges à découvrir</h2></div><button className="link-button" onClick={() => navigate('challenges')}>Tout voir <ArrowRight size={17}/></button></div>
        </>}
        {(page === 'challenges' || page === 'admin') && <><div className="kicker">{page === 'admin' ? 'ESPACE ADMIN' : 'CATALOGUE'}</div><div className="section-heading"><h1>{page === 'admin' ? 'Gérer les challenges' : 'Challenges'}</h1>{page === 'admin' && <button className="primary" onClick={() => openModal('edit')}><Plus size={18}/> Nouveau challenge</button>}</div>
          <div className="filters"><label className="search"><Search size={18}/><input placeholder="Rechercher un challenge" value={search} onChange={e => setSearch(e.target.value)}/></label>
            <select aria-label="Difficulté" value={difficulty} onChange={e => setDifficulty(e.target.value)}><option value="">Toutes les difficultés</option><option>FACILE</option><option>MOYEN</option><option>DIFFICILE</option></select></div></>}
        {['overview', 'challenges', 'admin'].includes(page) && <>
          {loading ? <div className="empty">Chargement des challenges…</div> : error ? <div className="empty"><p>{error}</p><button className="link-button" onClick={() => setRevision(n => n + 1)}>Réessayer <ArrowRight size={16}/></button></div> :
            displayed.length === 0 ? <div className="empty"><span className="empty-icon"><Layers3 size={25}/></span><h3>Aucun challenge à afficher</h3><p>{search || difficulty ? 'Modifiez les filtres pour élargir la recherche.' : 'Les challenges apparaîtront ici dès leur publication.'}</p></div> :
            <div className="cards">{displayed.map((item, index) => <article className="card" key={item.id}>
              <div className="card-top"><span className={'card-icon tone-' + index % 3}><Braces size={22}/></span><span className="badge">{item.difficulty || 'Sans niveau'}</span></div>
              <div className="card-theme">{item.theme || 'Algorithmique'}</div><h3>{item.title}</h3><p>{item.description}</p>
              <div className="card-footer"><span><Zap size={16}/> {item.points} pts</span><button className="link-button" onClick={() => { setSelected(item); navigate('solve') }}>Résoudre <ArrowRight size={16}/></button></div>
              {page === 'admin' && <div className="actions"><button onClick={() => openModal('edit', item)}><Pencil size={15}/> Modifier</button><button onClick={() => openModal('delete', item)}><Trash2 size={15}/> Supprimer</button></div>}
            </article>)}</div>}
        </>}
        {page === 'overview' && <section className="guide"><span className="guide-icon"><BookOpen size={22}/></span><div><h3>Votre espace de pratique</h3><p>Consultez les énoncés et leurs exemples depuis le catalogue.</p></div><ArrowDownRight className="guide-arrow" size={22}/></section>}
        {page === 'profile' && user && <section className="profile-panel"><span className="avatar large">{user.username[0].toUpperCase()}</span><h2>{user.username}</h2><p>{user.email}</p><span className="badge">{user.role}</span><div><button className="primary" onClick={() => openModal('profile')}>Modifier mon profil <Pencil size={16}/></button></div></section>}
      </div>
    </main>
    {modal && <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget && !busy) setModal('') }}>
      <section className="dialog" role="dialog" aria-modal="true" aria-label="Fenêtre de dialogue">
        <button className="close" aria-label="Fermer" onClick={() => setModal('')}><X size={20}/></button>
        <h2>{{ login: 'Connexion', register: 'Créer un compte', profile: 'Modifier mon profil', edit: selected ? 'Modifier le challenge' : 'Nouveau challenge', delete: 'Supprimer le challenge', detail: selected?.title }[modal]}</h2>
        {modal === 'detail' ? <div className="details"><span className="badge">{selected.difficulty}</span><p>{selected.description}</p>{selected.examples && <><h3>Exemples</h3><p>{selected.examples}</p></>}{selected.constraints && <><h3>Contraintes</h3><p>{selected.constraints}</p></>}</div> :
          <form onSubmit={submit} key={modal + (selected?.id || '')}>
            {['login', 'register'].includes(modal) && <><label>Email<input name="email" type="email" required autoComplete="email"/></label>
              {modal === 'register' && <label>Nom d’utilisateur<input name="username" required pattern="[a-zA-Z0-9_]{3,50}"/></label>}
              <label>Mot de passe<input name="password" type="password" required minLength={8} maxLength={72} autoComplete={modal === 'login' ? 'current-password' : 'new-password'}/></label></>}
            {modal === 'profile' && <><label>Nom d’utilisateur<input name="username" defaultValue={user?.username} required pattern="[a-zA-Z0-9_]{3,50}"/></label><label>URL de l’avatar<input name="avatarUrl" defaultValue={user?.avatarUrl || ''} maxLength={500}/></label></>}
            {modal === 'edit' && <><label>Titre<input name="title" defaultValue={selected?.title || ''} required/></label><label>Description<textarea name="description" defaultValue={selected?.description || ''} maxLength={2000} required/></label>
              <label>Thème<input name="theme" defaultValue={selected?.theme || ''} required/></label><label>Difficulté<select name="difficulty" defaultValue={selected?.difficulty || 'FACILE'}><option>FACILE</option><option>MOYEN</option><option>DIFFICILE</option></select></label>
              <label>Points<input name="points" type="number" min="1" defaultValue={selected?.points || 10} required/></label>
              <label>Exemples<textarea name="examples" maxLength={2000} defaultValue={selected?.examples || ''}/></label><label>Contraintes<textarea name="constraints" maxLength={2000} defaultValue={selected?.constraints || ''}/></label></>}
            {modal === 'delete' && <p>Confirmer la suppression de « {selected?.title} » ?</p>}
            {formError && <p className="form-error" role="alert">{formError}</p>}
            <button className="primary" disabled={busy}>{busy ? 'En cours…' : modal === 'delete' ? 'Supprimer' : modal === 'login' ? 'Se connecter' : modal === 'register' ? 'Créer mon compte' : 'Enregistrer'} <Check size={16}/></button>
          </form>}
      </section>
    </div>}
  </div>
}

createRoot(document.getElementById('root')).render(<App/>)
