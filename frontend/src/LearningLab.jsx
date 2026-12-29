import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, Box, GitBranch, Layers3, Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-react'
import { bfsFrames, bubbleFrames, lessons } from './algorithms'
import './learning.css'

const AlgorithmScene = lazy(() => import('./AlgorithmScene'))

function LessonPlayer({ lesson, onBack }) {
  const frames = useMemo(() => lesson.id === 'bubble' ? bubbleFrames() : bfsFrames(), [lesson.id])
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const frame = frames[step]
  useEffect(() => {
    if (!playing) return
    const timer = setInterval(() => setStep(current => Math.min(current + 1, frames.length - 1)), 850 / speed)
    return () => clearInterval(timer)
  }, [playing, speed, frames.length])
  useEffect(() => { if (step === frames.length - 1) setPlaying(false) }, [step, frames.length])

  function move(next) { setPlaying(false); setStep(Math.max(0, Math.min(next, frames.length - 1))) }
  function toggle() {
    if (step === frames.length - 1) setStep(0)
    setPlaying(!playing)
  }
  return <section className="lesson-player">
    <button className="back-link" onClick={onBack}><ArrowLeft size={17}/> Toutes les leçons</button>
    <div className="lesson-title"><div><div className="kicker">LEÇON INTERACTIVE · {lesson.category}</div><h1>{lesson.title}</h1></div><span className="badge">{lesson.complexity}</span></div>
    <div className="lesson-layout"><div className="learning-stage">
      <Suspense fallback={<div className="scene">Chargement de la scène 3D…</div>}>
        <AlgorithmScene type={lesson.id} frame={frame}/>
      </Suspense>
      <div className="scene-legend"><span><i className="legend-active"/> Étape active</span><span><i className="legend-done"/> Terminé</span>{lesson.id === 'bfs' && <span><i className="legend-queue"/> En file</span>}</div>
      <div className="player-controls">
        <button className="primary" onClick={toggle}>{playing ? <Pause size={17}/> : <Play size={17}/>} {playing ? 'Pause' : 'Lecture'}</button>
        <button className="control-button" onClick={() => move(step - 1)} disabled={step === 0} aria-label="Étape précédente"><SkipBack size={18}/></button>
        <button className="control-button" onClick={() => move(step + 1)} disabled={step === frames.length - 1} aria-label="Étape suivante"><SkipForward size={18}/></button>
        <button className="control-button" onClick={() => move(0)} aria-label="Recommencer"><RotateCcw size={18}/></button>
        <label className="speed">Vitesse <select value={speed} onChange={e => setSpeed(Number(e.target.value))}><option value={0.5}>0,5×</option><option value={1}>1×</option><option value={2}>2×</option></select></label>
      </div>
      <label className="timeline">Étape {step + 1} / {frames.length}<input type="range" min="0" max={frames.length - 1} value={step} onChange={e => move(Number(e.target.value))}/></label>
    </div>
    <aside className="lesson-sidebar">
      <div className="explanation" aria-live="polite"><div className="kicker">CE QUI SE PASSE</div><h3>{frame.message}</h3>
      {lesson.id === 'bfs' && <p>File · {frame.queue.join(' → ') || 'vide'} &nbsp; | &nbsp; Visités · {frame.visited.join(' → ') || 'aucun'}</p>}
      <p>Faites glisser la scène pour changer d’angle. Utilisez la molette pour zoomer.</p></div>
      <div className="explanation"><div className="kicker">LE PRINCIPE</div><h3>Comment ça marche ?</h3><p>{lesson.theory}</p></div>
      <div className="explanation"><h3>Exemple</h3><p>{lesson.example}</p></div>
      <div className="explanation"><h3>Complexité</h3><span className="badge">{lesson.complexity}</span><p>{lesson.cost}</p></div>
      <div className="explanation"><h3>Pseudo-code</h3><pre className="pseudocode">{lesson.pseudo}</pre></div>
    </aside>
    </div>
  </section>
}

export default function LearningLab() {
  const [selected, setSelected] = useState(null)
  if (selected) return <LessonPlayer key={selected.id} lesson={selected} onBack={() => setSelected(null)}/>
  return <section className="learning-lab">
    <div className="learning-intro"><span className="learning-icon"><Box size={27}/></span><div className="kicker">ESPACE APPRENTISSAGE</div>
      <h1>Comprendre les algorithmes en 3D</h1><p>Explorez les étapes, avancez à votre rythme et observez les structures en mouvement.</p>
    </div>
    <div className="section-heading"><div><div className="kicker">LEÇONS INTERACTIVES</div><h2>Choisir un algorithme</h2></div></div>
    <div className="cards">{lessons.map(lesson => <article className="card lesson-card" key={lesson.id}>
      <span className="card-icon">{lesson.id === 'bubble' ? <Layers3 size={23}/> : <GitBranch size={23}/>}</span>
      <div className="card-theme">{lesson.category} · {lesson.complexity}</div><h3>{lesson.title}</h3><p>{lesson.description}</p>
      <button className="link-button" onClick={() => setSelected(lesson)}>Explorer en 3D <ArrowRight size={17}/></button>
    </article>)}</div>
  </section>
}
