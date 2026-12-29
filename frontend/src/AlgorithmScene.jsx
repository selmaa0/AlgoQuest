import React, { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { graph } from './algorithms'

function label(text) {
  const canvas = document.createElement('canvas')
  canvas.width = 128; canvas.height = 128
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 76px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillText(text, 64, 65)
  const texture = new THREE.CanvasTexture(canvas)
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true }))
  sprite.scale.set(0.65, 0.65, 1)
  return sprite
}

export default function AlgorithmScene({ type, frame }) {
  const host = useRef(null)
  const latest = useRef(frame)
  const [unavailable, setUnavailable] = useState(false)
  latest.current = frame

  useEffect(() => {
    const element = host.current
    let renderer
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }) }
    catch { setUnavailable(true); return }
    setUnavailable(false)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setClearColor(0x142b29, 1)
    element.appendChild(renderer.domElement)
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100)
    camera.position.set(8, 8, 11)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.target.set(0, 1.1, 0)
    controls.enableDamping = true
    controls.minDistance = 7; controls.maxDistance = 24
    controls.maxPolarAngle = Math.PI / 2.05
    controls.update()
    scene.add(new THREE.HemisphereLight(0xe3fff2, 0x53635b, 2.3))
    const light = new THREE.DirectionalLight(0xfff0d1, 2.7)
    light.position.set(4, 9, 5); scene.add(light)
    const grid = new THREE.GridHelper(22, 22, 0x42655a, 0x29473e)
    grid.position.y = -0.03; scene.add(grid)
    const objects = new Map()
    const material = color => new THREE.MeshStandardMaterial({ color, roughness: 0.42 })
    if (type === 'bubble') {
      for (const bar of latest.current.bars) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.82, bar.value, 0.82), material(0x51b79a))
        mesh.position.set((bar.id - 2) * 1.3, bar.value / 2, 0)
        const tag = label(String(bar.value)); tag.position.y = bar.value / 2 + 0.45
        mesh.add(tag); scene.add(mesh); objects.set(bar.id, mesh)
      }
    } else {
      for (const [a, b] of graph.edges) {
        const from = graph.nodes.find(n => n.id === a), to = graph.nodes.find(n => n.id === b)
        const geometry = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(from.x, 0.7, from.z), new THREE.Vector3(to.x, 0.7, to.z),
        ])
        scene.add(new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: 0x86a99b })))
      }
      for (const node of graph.nodes) {
        const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.48, 32, 24), material(0x526b65))
        mesh.position.set(node.x, 0.7, node.z)
        const tag = label(node.id); tag.position.y = 0.65
        mesh.add(tag); scene.add(mesh); objects.set(node.id, mesh)
      }
    }
    function resize() {
      const { clientWidth: width, clientHeight: height } = element
      if (!width || !height) return
      camera.aspect = width / height; camera.updateProjectionMatrix()
      renderer.setSize(width, height)
    }
    const observer = new ResizeObserver(resize); observer.observe(element); resize()
    let animation
    function draw() {
      const current = latest.current
      if (type === 'bubble') {
        current.bars.forEach((bar, index) => {
          const mesh = objects.get(bar.id)
          if (!mesh) return
          mesh.position.x += ((index - (current.bars.length - 1) / 2) * 1.3 - mesh.position.x) * 0.13
          const color = current.active.includes(bar.id) ? 0xf6b65c : current.sorted.includes(bar.id) ? 0x36d399 : 0x51b79a
          mesh.material.color.lerp(new THREE.Color(color), 0.15)
        })
      } else {
        for (const [id, mesh] of objects) {
          const color = current.active === id ? 0xf6b65c : current.visited.includes(id) ? 0x36d399 : current.queue.includes(id) ? 0x8c9eff : 0x526b65
          mesh.material.color.lerp(new THREE.Color(color), 0.15)
        }
      }
      controls.update(); renderer.render(scene, camera)
      animation = requestAnimationFrame(draw)
    }
    draw()
    return () => {
      cancelAnimationFrame(animation); observer.disconnect(); controls.dispose()
      scene.traverse(object => {
        object.geometry?.dispose()
        const materials = object.material ? (Array.isArray(object.material) ? object.material : [object.material]) : []
        for (const mat of materials) { mat.map?.dispose(); mat.dispose() }
      })
      renderer.dispose(); renderer.domElement.remove()
    }
  }, [type])

  return <div className="scene" ref={host}>{unavailable && <p>La 3D WebGL est indisponible sur ce navigateur. Les étapes restent accessibles ci-dessous.</p>}</div>
}
