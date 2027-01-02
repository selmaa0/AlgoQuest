import React, { useEffect, useMemo, useRef, useState } from 'react'
import CodeMirror from '@uiw/react-codemirror'
import { javascript } from '@codemirror/lang-javascript'
import { python } from '@codemirror/lang-python'
import { indentWithTab } from '@codemirror/commands'
import { indentUnit } from '@codemirror/language'
import { EditorView, keymap } from '@codemirror/view'
import { oneDark } from '@codemirror/theme-one-dark'
import { ArrowLeft, CheckCircle2, Code2, Lightbulb, Play, RotateCcw, Send, Terminal, XCircle } from 'lucide-react'
import { api } from './api'
import './solver.css'

const starter = {
  javascript: 'function solve(input) {\n  // Votre solution\n  return input;\n}',
  python: 'def solve(input):\n    # Votre solution\n    return input\n',
}

const inputGuides = {
  'Parcours en profondeur': 'Entrée JSON sous forme de texte avec start et edges. Visitez les voisins par identifiant croissant et renvoyez la liste des sommets.',
  "Hauteur d'un arbre": 'Entrée JSON sous forme de texte, en ordre de niveau. Renvoyez le nombre de niveaux non vides.',
}

const verdicts = {
  Accepted: 'Solution acceptée',
  WrongAnswer: 'Réponse incorrecte',
  TimeLimitExceeded: 'Temps limite dépassé',
  ExecutionError: 'Erreur d’exécution',
}

export default function Solver({ challenge, token, onBack }) {
  const [language, setLanguage] = useState('javascript')
  const [drafts, setDrafts] = useState(starter)
  const [input, setInput] = useState('5')
  const [result, setResult] = useState(null)
  const [running, setRunning] = useState(false)
  const [status, setStatus] = useState('')
  const [feedback, setFeedback] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [hint, setHint] = useState(null)
  const [hintInfo, setHintInfo] = useState(null)
  const [hintLoading, setHintLoading] = useState(false)
  const [hintError, setHintError] = useState('')
  const worker = useRef(null)
  const timer = useRef(null)
  const extensions = useMemo(() => [
    language === 'python' ? python() : javascript(),
    indentUnit.of(language === 'python' ? '    ' : '  '),
    keymap.of([indentWithTab]),
    EditorView.contentAttributes.of({ 'aria-label': 'Éditeur de code ' + language }),
  ], [language])

  useEffect(() => () => { worker.current?.terminate(); clearTimeout(timer.current) }, [])
  useEffect(() => {
    let active = true
    setHint(null); setHintInfo(null); setHintError('')
    if (token) api('/api/submissions/hint/' + challenge.id, { token })
      .then(info => {
        if (active) {
          setHintInfo(info)
          if (info.hint) setHint(info)
        }
      }).catch(() => {})
    return () => { active = false }
  }, [token, challenge.id])
  function stop() { worker.current?.terminate(); worker.current = null; clearTimeout(timer.current) }
  function changeLanguage(value) {
    stop(); setRunning(false); setResult(null); setStatus(''); setFeedback(null); setLanguage(value)
  }

  async function submit() {
    setSubmitting(true); setFeedback(null)
    try {
      const response = await api('/api/submissions', {
        method: 'POST', token, body: { challengeId: challenge.id, language, code: drafts[language] },
      })
      setFeedback({ ...response, message: verdicts[response.verdict] || response.verdict })
      if (response.passed) setHintInfo(previous => previous ? { ...previous, hintPenalty: 0 } : previous)
    } catch (error) {
      setFeedback({ message: error.message || 'Soumission indisponible.' })
    } finally { setSubmitting(false) }
  }

  async function revealHint() {
    setHintLoading(true); setHintError('')
    try {
      setHint(await api('/api/submissions/hint', {
        method: 'POST', token, body: { challengeId: challenge.id },
      }))
    } catch (error) { setHintError(error.message || 'Indice indisponible.') }
    finally { setHintLoading(false) }
  }

  function run() {
    stop(); setRunning(true); setResult(null)
    setStatus(language === 'python' ? 'Chargement de Python…' : 'Exécution…')
    const instance = language === 'python'
      ? new Worker(new URL('./python.worker.js', import.meta.url), { type: 'module' })
      : new Worker(new URL('./runner.worker.js', import.meta.url), { type: 'module' })
    worker.current = instance
    function finish(value) { stop(); setResult(value); setRunning(false); setStatus('') }
    instance.onmessage = ({ data }) => {
      if (data.ready) {
        clearTimeout(timer.current); setStatus('Exécution…')
        timer.current = setTimeout(() => finish({ error: 'Temps d’exécution dépassé (5 s).' }), 5000)
      } else finish(data)
    }
    instance.onerror = () => finish({ error: 'Impossible de lancer le code.' })
    timer.current = setTimeout(() => finish({ error: 'Délai d’exécution dépassé.' }), language === 'python' ? 60000 : 5000)
    instance.postMessage({ code: drafts[language], input })
  }

  return <section className="solver workspace-solver">
    <button className="back-link" onClick={onBack}><ArrowLeft size={17}/> Retour aux challenges</button>
    <div className="solver-grid">
      <article className="statement">
        <div className="kicker">CHALLENGE · ÉNONCÉ</div>
        <h1>{challenge.title}</h1>
        <div className="statement-tags">
          <span className="badge">{challenge.difficulty}</span>
          <span className="badge">{challenge.theme}</span>
          <span className="badge">{challenge.points} points</span>
        </div>
        <p>{challenge.description}</p>
        {challenge.examples && <><h3>Exemples</h3><p className="statement-detail">{challenge.examples}</p></>}
        {challenge.constraints && <><h3>Contraintes</h3><p className="statement-detail">{challenge.constraints}</p></>}
        <div className="solver-note">
          <strong><Code2 size={17}/> Format de la solution</strong>
          <p>Écrivez une fonction <code>solve(input)</code>. L’entrée est une chaîne de texte et le résultat doit être sérialisable en JSON.</p>
          {inputGuides[challenge.title] && <p>{inputGuides[challenge.title]}</p>}
        </div>
        <div className="hint-box">
          <strong><Lightbulb size={18}/> Besoin d’un indice ?</strong>
          {hint ? <p className="hint-text">{hint.hint}</p> : hintInfo?.available === false ? <p>Aucun indice disponible pour ce challenge.</p> : <>
            <p>{hintInfo?.hintPenalty === 0 ? 'Vous pouvez consulter cet indice sans pénalité.' : 'Débloquer un indice retire jusqu’à 3 points lors de la première réussite.'}</p>
            <button className="hint-button" disabled={!token || hintLoading} onClick={revealHint}>
              {hintLoading ? 'Chargement…' : 'Voir l’indice' + (hintInfo?.hintPenalty === 0 ? '' : ' · −' + (hintInfo?.hintPenalty ?? 3) + ' pts')}
            </button>
            {!token && <small>Connectez-vous pour débloquer un indice.</small>}
          </>}
          {hint && <small>{hint.hintPenalty ? 'Pénalité appliquée à la réussite : −' + hint.hintPenalty + ' points.' : 'Aucune pénalité supplémentaire.'}</small>}
          {hintError && <p role="alert">{hintError}</p>}
        </div>
      </article>
      <div className="editor-panel">
        <div className="editor-header">
          <span><Code2 size={19}/> Espace de code</span>
          <select aria-label="Langage" value={language} onChange={e => changeLanguage(e.target.value)}>
            <option value="javascript">JavaScript</option><option value="python">Python</option>
          </select>
        </div>
        {feedback && <div className={'verdict-banner ' + (feedback.passed ? 'accepted' : 'failed')} role="status" aria-live="polite">
          {feedback.passed ? <CheckCircle2 size={23}/> : <XCircle size={23}/>}
          <div><strong>{feedback.message}</strong>
            <p>{feedback.passed
              ? feedback.alreadyCompleted ? 'Challenge déjà réussi. Aucun point supplémentaire.'
                : '+' + (feedback.awardedPoints ?? challenge.points) + ' points gagnés' + (feedback.hintPenalty ? ' après la pénalité de l’indice' : '') + '. Progression enregistrée.'
              : 'Vérifiez votre solution puis soumettez-la à nouveau.'}</p>
          </div>
        </div>}
        <CodeMirror key={language} value={drafts[language]} height="340px" theme={oneDark}
          extensions={extensions} basicSetup={{ lineNumbers: true, foldGutter: true, highlightActiveLine: true, bracketMatching: true, closeBrackets: true, indentOnInput: true, autocompletion: true }}
          onChange={value => { setDrafts(previous => ({ ...previous, [language]: value })); setFeedback(null) }}/>
        <div className="editor-toolbar">
          <button className="reset-code" disabled={running || submitting} onClick={() => {
            setDrafts(previous => ({ ...previous, [language]: starter[language] })); setResult(null); setFeedback(null)
          }}><RotateCcw size={15}/> Réinitialiser</button>
          <div className="editor-actions">
            <button className="secondary-action" disabled={running || submitting} onClick={run}><Play size={16}/> {running ? status : 'Exécuter'}</button>
            <button className="primary" disabled={!token || submitting || running} onClick={submit}><Send size={16}/> {submitting ? 'Validation…' : 'Soumettre'}</button>
          </div>
        </div>
        {!token && <p className="submission-message">Connectez-vous pour soumettre une solution.</p>}
        <details className="test-panel" open>
          <summary><Terminal size={17}/> Test local</summary>
          <label>Entrée<textarea value={input} onChange={e => setInput(e.target.value)} rows={2}/></label>
          <div className="output" aria-live="polite"><strong>Sortie</strong><pre>{result
            ? [...(result.logs || []), result.error ? 'Erreur : ' + result.error : result.result].join('\n')
            : 'Exécutez le code pour voir le résultat.'}</pre></div>
          <small>Exécuter teste cette entrée dans le navigateur. Soumettre vérifie les cas du serveur.</small>
        </details>
      </div>
    </div>
  </section>
}
