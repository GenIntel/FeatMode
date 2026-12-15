// Animated teaser (Fig. 1) for design C2. Plain JS, no dependencies.
// The inline SVG in index.html is the static figure. This script moves the mode embedding z from the centre of the
// mode embedding space towards one teacher embedding at a time, holds, and returns (DINOv3-L, VGGT-Ω, DIY-SC, SigLIP2-L).
// While z sits at a teacher, the teacher is emphasised, a pulse runs from z through the aggregator, and the
// teacher's map in the task-specific feature stack grows in place (the stack keeps its order).
// Hover or focus on a teacher moves z there and pauses the loop.
// A click (or Enter) pins z at that teacher until it is clicked again or the play button is pressed.
// prefers-reduced-motion: no autoplay and no tweens (the play button still starts the loop on request).
// The loop pauses while the figure is off screen or the tab is hidden.
(function () {
  const svg = document.getElementById('teaserSvg')
  if (!svg) return
  const btn = document.getElementById('teaserPlay')

  // Timing (ms) per teacher: out, hold, back, pause at the centre. One cycle of four teachers is 4 x 3.0 s.
  const T_OUT = 850, T_HOLD = 1250, T_BACK = 700, T_CENTRE = 200, T_START = 900
  const ORDER = ['dinov3_l', 'vggt_omega', 'diy_sc', 'siglip2_l']
  const STOP = 0.82 // fraction of the way from the centre to the teacher where z stops (just short of the marker)
  const C = { x: 407, y: 361 }
  const TEACH = {
    dinov3_l: { x: 216.08, y: 256.35, color: '#0072B2', word: 'semantics' },
    vggt_omega: { x: 597.92, y: 256.35, color: '#009E73', word: 'geometry' },
    siglip2_l: { x: 216.08, y: 465.65, color: '#444444', word: 'language' },
    diy_sc: { x: 597.92, y: 465.65, color: '#CC79A7', word: 'correspondence' },
  }
  const target = id => id ? { x: C.x + STOP * (TEACH[id].x - C.x), y: C.y + STOP * (TEACH[id].y - C.y) } : { ...C }

  const zEl = svg.querySelector('#tzZ')
  const word = svg.querySelector('#tzWord')
  const sheets = [...svg.querySelectorAll('.tz-sheet')]
  const groups = [...svg.querySelectorAll('.tz-teacher')]
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  let pos = { ...C }, raf = 0, token = 0, running = false
  let visible = true, pageVisible = !document.hidden, userPaused = reduced, pinned = null, hovered = null
  let fx = [], resumeTimer = 0, nextIdx = 0

  const place = p => { pos = p; zEl.setAttribute('transform', `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)})`) }
  const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
  const later = (fn, ms) => fx.push(setTimeout(fn, ms))
  const clearFx = () => { fx.forEach(clearTimeout); fx = [] }

  // Tween z to p. Resolves true when done, false when cancelled by a newer token.
  function go(p, dur, my) {
    cancelAnimationFrame(raf)
    if (reduced || dur <= 0) { place(p); return Promise.resolve(my === token) }
    const from = { ...pos }, t0 = performance.now()
    return new Promise(res => {
      const step = now => {
        if (my !== token) return res(false)
        const k = Math.min(1, (now - t0) / dur), e = ease(k)
        place({ x: from.x + (p.x - from.x) * e, y: from.y + (p.y - from.y) * e })
        if (k < 1) raf = requestAnimationFrame(step); else res(true)
      }
      raf = requestAnimationFrame(step)
    })
  }
  const wait = (ms, my) => new Promise(res => setTimeout(() => res(my === token), ms))

  function restart(el, cls) { el.classList.remove(cls); void el.getBoundingClientRect(); el.classList.add(cls) }

  // Emphasise teacher id (or none). With id set, the arrival chain runs: z pulse -> aggregator -> output pulse -> features.
  function setActive(id) {
    clearFx()
    svg.classList.toggle('tz-has-active', !!id)
    groups.forEach(g => { const on = g.dataset.t === id; g.classList.toggle('on', on); g.setAttribute('aria-pressed', on && pinned === id) })
    svg.querySelectorAll('.tz-arrow').forEach(a => a.classList.toggle('on', a.dataset.t === id))
    if (!id) return // the features and the task word keep the last teacher until z reaches the next one
    if (reduced) { markStack(id); return }
    restart(svg, 'tz-pulse-run')
    later(() => markStack(id), 500)
  }
  // Mark the map of teacher id in the feature stack (fixed order as in Fig. 1) and show its task word.
  function markStack(id) {
    svg.classList.add('tz-has-sheet')
    sheets.forEach(s => s.classList.toggle('on', s.dataset.t === id))
    word.textContent = TEACH[id].word
    word.setAttribute('fill', TEACH[id].color)
    word.classList.add('show')
  }

  let first = true
  async function loop(my) {
    if (pos.x !== C.x || pos.y !== C.y) { // resumed away from the centre: return first
      setActive(null)
      if (!(await go(C, T_BACK, my))) return
      if (!(await wait(T_CENTRE, my))) return
    } else if (!(await wait(first ? T_START : 300, my))) return
    first = false
    while (my === token) {
      const id = ORDER[nextIdx]
      setActive(null)
      if (!(await go(target(id), T_OUT, my))) return
      setActive(id)
      if (!(await wait(T_HOLD, my))) return
      nextIdx = (nextIdx + 1) % ORDER.length
      setActive(null)
      if (!(await go(C, T_BACK, my))) return
      if (!(await wait(T_CENTRE, my))) return
    }
  }

  function update() {
    const should = !userPaused && !pinned && !hovered && visible && pageVisible
    if (should && !running) { running = true; token++; loop(token) }
    if (!should && running) { running = false; token++; cancelAnimationFrame(raf) }
    if (btn) {
      const paused = userPaused || !!pinned
      btn.setAttribute('aria-pressed', String(!paused))
      btn.classList.toggle('paused', paused)
      btn.querySelector('.lbl').textContent = paused ? 'Play animation' : 'Pause animation'
    }
  }

  // Jump to a teacher on user request (hover, focus, click).
  function show(id) {
    token++; running = false
    nextIdx = (ORDER.indexOf(id) + 1) % ORDER.length
    const my = token
    setActive(null)
    go(target(id), 450, my).then(ok => { if (ok || reduced) setActive(id) })
  }

  groups.forEach(g => {
    const id = g.dataset.t
    g.addEventListener('mouseenter', () => { clearTimeout(resumeTimer); hovered = id; if (!pinned) show(id); update() })
    g.addEventListener('mouseleave', () => {
      hovered = null
      clearTimeout(resumeTimer)
      resumeTimer = setTimeout(() => { if (!pinned && !hovered) { setActive(null); update() } }, 1200)
    })
    g.addEventListener('focus', () => { hovered = id; if (!pinned) show(id); update() })
    g.addEventListener('blur', () => { hovered = null; if (!pinned) setActive(null); update() })
    const toggle = () => {
      if (pinned === id) { pinned = null; userPaused = false; setActive(null) }
      else { pinned = id; show(id) }
      update()
    }
    g.addEventListener('click', toggle)
    g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle() } })
  })
  if (btn) btn.addEventListener('click', () => {
    if (userPaused || pinned) { userPaused = false; pinned = null; hovered = null; setActive(null) }
    else userPaused = true
    update()
  })
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { visible = es[0].isIntersecting; update() }, { threshold: 0.2 }).observe(svg)
  document.addEventListener('visibilitychange', () => { pageVisible = !document.hidden; update() })
  svg.classList.add('tz-live')
  update()
})()
