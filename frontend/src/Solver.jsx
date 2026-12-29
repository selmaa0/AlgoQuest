import React, { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Code2, Play, RotateCcw, Terminal } from 'lucide-react'

const initialCode = `function solve(input) {
  // Écrivez votre solution ici
  return input;
}`

export default function Solver({ challenge, onBack }) {
  const [code, setCode] = useState(initialCode)
  const [input, setInput] = useState('5')
  const [result, setResult] = useState(null)
  const [running, setRunning] = useState(false)
  const worker = useRef(null)
  const timer = useRef(null)
  useEffect(() => () => { worker.current?.terminate(); clearTimeout(timer.current) }, [])

  function run() {
    worker.current?.terminate()
    clearTimeout(timer.current)
    setRunning(true); setResult(null)
    const instance = new Worker(new URL('./runner.worker.js', import.meta.url), { type: 'module' })
    worker.current = instance
    function finish(value) {
      clearTimeout(timer.current); instance.terminate(); worker.current = null
      setResult(value); setRunning(false)
    }
    instance.onmessage = event => finish(event.data)
    instance.onerror = () => finish({ error: 'Impossible de lancer le code.' })
    timer.current = setTimeout(() => finish({ error: 'Temps d’exécution dépassé (2 s).' }), 2000)
    instance.postMessage({ code, input })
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
        <div className="solver-note">La fonction <code>solve(input)</code> reçoit le texte de votre entrée de test. Adaptez sa conversion à l’énoncé.</div>
      </article>
      <div className="editor-panel">
        <div className="editor-header"><span><Code2 size={18}/> Éditeur</span><span className="language">JavaScript</span></div>
        <textarea className="code-editor" aria-label="Code JavaScript" spellCheck={false} value={code} onChange={e => setCode(e.target.value)}
          onKeyDown={e => { if (e.key === 'Tab') { e.preventDefault(); const el = e.currentTarget; const start = el.selectionStart; const end = el.selectionEnd; setCode(code.slice(0, start) + '  ' + code.slice(end)); requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = start + 2 }) } }}/>
        <div className="editor-toolbar"><button className="back-link" onClick={() => { setCode(initialCode); setResult(null) }}><RotateCcw size={15}/> Réinitialiser</button><button className="primary" disabled={running} onClick={run}><Play size={16}/> Exécuter</button></div>
        <div className="test-panel"><h3><Terminal size={17}/> Test local</h3>
          <label>Entrée<textarea value={input} onChange={e => setInput(e.target.value)} rows={2}/></label>
          <div className="output" aria-live="polite"><strong>Sortie</strong><pre>{result ? [...(result.logs || []), result.error ? 'Erreur : ' + result.error : result.result].join('\n') : 'Exécutez le code pour voir le résultat.'}</pre></div>
          <small>Exécution dans votre navigateur. Aucun résultat n’est enregistré ou validé par le serveur.</small>
        </div>
      </div>
    </div>
  </section>
}
