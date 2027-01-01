import React, { useEffect, useMemo, useRef, useState } from 'react'
import CodeMirror from '@uiw/react-codemirror'
import { javascript } from '@codemirror/lang-javascript'
import { python } from '@codemirror/lang-python'
import { indentWithTab } from '@codemirror/commands'
import { indentUnit } from '@codemirror/language'
import { EditorView, keymap } from '@codemirror/view'
import { oneDark } from '@codemirror/theme-one-dark'
import { ArrowLeft, Code2, Lightbulb, Play, RotateCcw, Send, Terminal } from 'lucide-react'
import { api } from './api'
import './solver.css'

const starter = {
  javascript: `function solve(input) {
  // Écrivez votre solution ici
  return input;
}`,
  python: `def solve(input):
    # Écrivez votre solution ici
    return input
`,
}

const inputGuides = {
  'Parcours en profondeur': 'Entrée JSON en chaîne, par exemple {"start":1,"edges":[[1,2],[2,3]]}. Les arêtes sont non orientées. Visitez les voisins par identifiant croissant et renvoyez la liste des sommets.',
  "Hauteur d'un arbre": 'Entrée JSON en chaîne, par exemple [1,null,2,3]. Les enfants sont indiqués en ordre de niveau, de gauche à droite pour chaque nœud non nul. Renvoyez le nombre de niveaux.',
}

export default function Solver({ challenge, token, onBack }) {
  const [language, setLanguage] = useState('javascript')
  const [drafts, setDrafts] = useState(starter)
  const [input, setInput] = useState('5')
  const [result, setResult] = useState(null)
  const [running, setRunning] = useState(false)
  const [status, setStatus] = useState('')
  const [verdict, setVerdict] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const worker = useRef(null)
  const timer = useRef(null)
  const extensions = useMemo(() => [
    language === 'python' ? python() : javascript(),
    indentUnit.of(language === 'python' ? '    ' : '  '),
    keymap.of([indentWithTab]),
    EditorView.contentAttributes.of({ 'aria-label': 'Éditeur de code ' + language }),
  ], [language])

  useEffect(() => () => { worker.current?.terminate(); clearTimeout(timer.current) }, [])
  function stop() { worker.current?.terminate(); worker.current = null; clearTimeout(timer.current) }
  function changeLanguage(value) {
    stop(); setRunning(false); setResult(null); setStatus(''); setVerdict(''); setLanguage(value)
  }
  async function submit() {
    setSubmitting(true); setVerdict('')
    try {
      const response = await api('/api/submissions', {
        method: 'POST', token, body: { challengeId: challenge.id, language, code: drafts[language] },
      })
      const labels = { Accepted: 'Solution acceptée', WrongAnswer: 'Réponse incorrecte', TimeLimitExceeded: 'Temps dépassé', ExecutionError: 'Erreur d’exécution' }
      setVerdict(labels[response.verdict] || response.verdict)
    } catch (error) { setVerdict(error.message || 'Soumission indisponible.') }
    finally { setSubmitting(false) }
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

  return <section className="solver">
    <button className="back-link" onClick={onBack}><ArrowLeft size={17}/> Retour aux challenges</button>
    <div className="solver-grid">
      <article className="statement">
        <div className="kicker">ÉNONCÉ</div><h1>{challenge.title}</h1>
        <div className="statement-tags"><span className="badge">{challenge.difficulty}</span><span className="badge">{challenge.theme}</span><span className="badge">{challenge.points} points</span></div>
        <p>{challenge.description}</p>
        {challenge.examples && <><h3>Exemples</h3><p>{challenge.examples}</p></>}
        {challenge.constraints && <><h3>Contraintes</h3><p>{challenge.constraints}</p></>}
        <div className="solver-note"><strong><Lightbulb size={16}/> Pour commencer</strong>
          <p>Identifiez l’entrée et le résultat attendu. Écrivez une fonction <code>solve(input)</code> qui reçoit l’entrée sous forme de texte et renvoie votre résultat.</p>
          {inputGuides[challenge.title] && <p>{inputGuides[challenge.title]}</p>}
          <p>Convertissez le texte si nécessaire, puis testez un cas simple et un cas limite.</p>
        </div>
      </article>
      <div className="editor-panel">
        <div className="editor-header"><span><Code2 size={18}/> Éditeur</span>
          <select aria-label="Langage" value={language} onChange={e => changeLanguage(e.target.value)}>
            <option value="javascript">JavaScript</option><option value="python">Python</option>
          </select>
        </div>
        <CodeMirror key={language} value={drafts[language]} height="320px" theme={oneDark}
          extensions={extensions} basicSetup={{ lineNumbers: true, foldGutter: true, highlightActiveLine: true, bracketMatching: true, closeBrackets: true, indentOnInput: true, autocompletion: true }}
          onChange={value => { setDrafts(previous => ({ ...previous, [language]: value })); setVerdict('') }}/>
        <div className="editor-toolbar">
          <button className="back-link" disabled={running} onClick={() => { setDrafts(previous => ({ ...previous, [language]: starter[language] })); setResult(null) }}><RotateCcw size={15}/> Réinitialiser</button>
          <button className="primary" disabled={running} onClick={run}><Play size={16}/> {running ? status : 'Exécuter'}</button>
          <button className="primary" disabled={!token || submitting || running} onClick={submit}><Send size={16}/> {submitting ? 'Validation…' : 'Soumettre'}</button>
        </div>
        {!token && <p className="submission-message">Connectez-vous pour soumettre une solution.</p>}
        {verdict && <p className="submission-message" role="status">{verdict}</p>}
        <div className="test-panel"><h3><Terminal size={17}/> Test local</h3>
          <label>Entrée<textarea value={input} onChange={e => setInput(e.target.value)} rows={2}/></label>
          <div className="output" aria-live="polite"><strong>Sortie</strong><pre>{result ? [...(result.logs || []), result.error ? 'Erreur : ' + result.error : result.result].join('\n') : 'Exécutez le code pour voir le résultat.'}</pre></div>
          <small>Exécuter lance un test local. Soumettre vérifie la solution sur les cas de test du serveur.</small>
        </div>
      </div>
    </div>
  </section>
}
