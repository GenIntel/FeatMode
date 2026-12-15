// Shared data and the similarity-map viewer for the FeatMode page drafts of 2026-12-15. Plain JS, no dependencies.
// Paths are relative to a design folder (design_x/index.html), so assets live in assets/.
// Based on drafts_2026-12-12/assets/featmode.js. Changes: Tab. 1 follows the current paper (Best teacher row, Ours header row),
// and the viewer autoplay runs only while the viewer is on screen and not under prefers-reduced-motion.
(function () {
  const ASSETS = 'assets/'

  // Teacher colours and markers as in the paper (preamble.tex, figures/method_fig_style.tex).
  const teachers = [
    { id: 'dinov3_l', name: 'DINOv3-L', short: 'DINOv3-L', color: '#0072B2', marker: '●', role: 'dense semantics' },
    { id: 'siglip2_l', name: 'SigLIP2-L', short: 'SigLIP2-L', color: '#444444', marker: '▼', role: 'language alignment' },
    { id: 'da2_l', name: 'Depth Anything 2-L', short: 'DA2-L', color: '#D55E00', marker: '■', role: 'monocular depth' },
    { id: 'vggt_omega', name: 'VGGT-Ω', short: 'VGGT-Ω', color: '#009E73', marker: '◆', role: '3D geometry' },
    { id: 'diy_sc', name: 'DIY-SC', short: 'DIY-SC', color: '#CC79A7', marker: '▲', role: 'semantic correspondence' },
  ]

  // Rows of Fig. S1 (figures/supp_qual_maps_img). Credits from the figure caption and photos.json.
  const photos = [
    { id: 'fennec', label: 'Fennec', credit: 'ImageNet validation set' },
    { id: 'spair-cat', label: 'Cat', credit: 'SPair-71k' },
    { id: 'spair-car', label: 'Car', credit: 'SPair-71k' },
    { id: 'macaw', label: 'Macaw', credit: 'Christopher Kuszajewski, CC0, Wikimedia Commons' },
    { id: 'scooter-pair', label: 'Scooters', credit: 'Cosmic Console, CC0, Wikimedia Commons' },
    { id: 'faience-hippo', label: 'Hippopotamus figurine', credit: 'The Metropolitan Museum of Art, CC0' },
  ]

  const mapSrc = (p, t) => `${ASSETS}maps/${p}_${t}.jpg`
  const inputSrc = p => `${ASSETS}maps/${p}_input.jpg`
  const reducedMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  // Mount the viewer into root. Builds: stage (photo + map overlay), teacher strip, photo strip, blend slider, caption.
  function mountViewer(root, opts = {}) {
    const state = { p: opts.photo || 'macaw', t: opts.teacher || 'dinov3_l', blend: 1, auto: opts.autoplay !== false && !reducedMotion(), timer: null, visible: false }
    root.classList.add('fmv')
    root.innerHTML = `
      <div class="fmv-stage">
        <img class="fmv-input" alt="">
        <img class="fmv-map" alt="">
        <div class="fmv-tag"><span class="fmv-tag-z">z</span> <span class="fmv-tag-name"></span></div>
      </div>
      <div class="fmv-controls">
        <div class="fmv-label">Mode embedding</div>
        <div class="fmv-teachers" role="tablist" aria-label="Teacher embedding"></div>
        <label class="fmv-blend"><span>Photo</span><input type="range" min="0" max="100" value="100" aria-label="Blend between photo and similarity map"><span>Map</span></label>
        <div class="fmv-label">Image</div>
        <div class="fmv-photos" role="tablist" aria-label="Image"></div>
        <p class="fmv-caption"></p>
      </div>`
    const $ = s => root.querySelector(s)
    const tWrap = $('.fmv-teachers'), pWrap = $('.fmv-photos')
    teachers.forEach((t, i) => {
      const b = document.createElement('button')
      b.type = 'button'; b.className = 'fmv-t'; b.dataset.t = t.id; b.style.setProperty('--c', t.color)
      b.innerHTML = `<img alt=""><span class="fmv-t-name"><span class="fmv-mk">${t.marker}</span> ${t.short}</span>`
      b.title = `${t.name} embedding (${t.role}), key ${i + 1}`
      b.addEventListener('click', () => { stopAuto(); set({ t: t.id }) })
      b.addEventListener('mouseenter', () => { if (opts.hover) { stopAuto(); set({ t: t.id }) } })
      tWrap.appendChild(b)
    })
    photos.forEach(p => {
      const b = document.createElement('button')
      b.type = 'button'; b.className = 'fmv-p'; b.dataset.p = p.id; b.title = p.label
      b.innerHTML = `<img src="${inputSrc(p.id)}" alt="${p.label}">`
      b.addEventListener('click', () => { stopAuto(); set({ p: p.id }) })
      pWrap.appendChild(b)
    })
    $('.fmv-blend input').addEventListener('input', e => { stopAuto(); set({ blend: e.target.value / 100 }) })
    root.tabIndex = 0
    root.addEventListener('keydown', e => {
      const k = +e.key
      if (k >= 1 && k <= teachers.length) { stopAuto(); set({ t: teachers[k - 1].id }) }
      const pi = photos.findIndex(p => p.id === state.p)
      if (e.key === 'ArrowRight') { stopAuto(); set({ p: photos[(pi + 1) % photos.length].id }) }
      if (e.key === 'ArrowLeft') { stopAuto(); set({ p: photos[(pi + photos.length - 1) % photos.length].id }) }
    })

    // Preload all maps so switching is instant.
    photos.forEach(p => teachers.forEach(t => { const im = new Image(); im.src = mapSrc(p.id, t.id) }))

    function set(ch) {
      Object.assign(state, ch)
      const t = teachers.find(x => x.id === state.t), p = photos.find(x => x.id === state.p)
      $('.fmv-input').src = inputSrc(p.id)
      $('.fmv-input').alt = p.label
      $('.fmv-map').src = mapSrc(p.id, t.id)
      $('.fmv-map').alt = `Cosine similarity map of Ours-L with the ${t.name} embedding`
      $('.fmv-map').style.opacity = state.blend
      root.style.setProperty('--active', t.color)
      $('.fmv-tag-name').textContent = `${t.name} embedding`
      tWrap.querySelectorAll('.fmv-t').forEach(b => {
        b.querySelector('img').src = mapSrc(p.id, b.dataset.t)
        b.classList.toggle('on', b.dataset.t === t.id)
        b.setAttribute('aria-selected', b.dataset.t === t.id)
      })
      pWrap.querySelectorAll('.fmv-p').forEach(b => { b.classList.toggle('on', b.dataset.p === p.id); b.setAttribute('aria-selected', b.dataset.p === p.id) })
      $('.fmv-caption').innerHTML = (opts.caption || 'Cosine similarity between the representation at the query patch (cross) and at every patch for various images.') + ` <span class="fmv-credit">Photo: ${p.credit}.</span>`
      if (opts.onChange) opts.onChange(state, t, p)
    }
    // Autoplay cycles the teacher embeddings while the viewer is on screen. Any interaction stops it for good.
    function tick() {
      const i = teachers.findIndex(t => t.id === state.t)
      set({ t: teachers[(i + 1) % teachers.length].id })
    }
    function runAuto() {
      clearInterval(state.timer)
      if (state.auto && state.visible) state.timer = setInterval(tick, opts.interval || 1800)
    }
    function stopAuto() { state.auto = false; clearInterval(state.timer); root.classList.remove('fmv-auto') }
    if (state.auto) {
      root.classList.add('fmv-auto')
      root.addEventListener('pointerdown', stopAuto, { once: true })
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(es => { state.visible = es[0].isIntersecting; runAuto() }, { threshold: 0.35 }).observe(root)
      } else { state.visible = true; runAuto() }
    }
    set({})
    return { set, state, stop: stopAuto }
  }

  // Tab. 1 (tab:main_comparison, sec/3_method.tex of 2026-12-15), values as printed. b: bold (best), u: underlined (second best).
  // Columns: ADE mIoU, Depth RMSE, Normals RMSE°, SPair PCK@0.1, NAVI @2cm, IN-1k top-1.
  // Row kinds: plain rows, kind 'best' (derived Best teacher row, markers per column), kind 'oursHead' (Ours-x label with
  // backbone and teachers, params), kind 'ours' (indented sub-rows of Ours, markers per column for the best-teacher row).
  // gap: extra space above the row (\addlinespace). teacher: marker after the name. pub: published value with the model's own text head.
  const tasks = [
    { key: 'ade', name: 'ADE', group: 'Semantics', metric: 'mIoU', higher: true },
    { key: 'depth', name: 'Depth', group: 'Geometry', metric: 'RMSE', higher: false },
    { key: 'normals', name: 'Normals', group: 'Geometry', metric: 'RMSE°', higher: false },
    { key: 'spair', name: 'SPair', group: 'Correspondence', metric: 'PCK@0.1', higher: true },
    { key: 'navi', name: 'NAVI', group: 'Correspondence', metric: '@2cm', higher: true },
    { key: 'in1k', name: 'IN-1k', group: 'Language', metric: 'top-1', higher: true },
  ]
  const BEST_MK = ['dinov3_l', 'vggt_omega', 'vggt_omega', 'diy_sc', 'dinov3_l', 'siglip2_l']
  const bestTeacher = { kind: 'best', name: 'Best teacher', v: ['52.12', '0.292', '25.30', '69.76', '61.54', '81.72'], mk: BEST_MK, gap: true }
  const OURS_TEACHERS = ['dinov3_l', 'siglip2_l', 'da2_l', 'vggt_omega', 'diy_sc']
  const table = {
    B: [
      { name: 'DINOv2-B w. reg.', params: '86M', v: ['46.58', '0.421', '30.74', '54.84', '54.62', '70.25'] },
      { name: 'DINOv3-B', params: '86M', v: ['49.19', '0.382', '29.84', '50.71', '56.05', '64.85'], b: [0] },
      { name: 'DIY-SC', teacher: 'diy_sc', params: '87M', v: ['44.54', '0.469', '33.66', '69.76', '57.24', '67.34'], b: [3, 4] },
      { name: 'RADIOv2.5-B', params: '98M', v: ['47.62', '0.393', '32.03', '46.90', '53.87', '69.69'], pub: { 5: '68.89' }, gap: true },
      { name: 'C-RADIOv3-B', params: '98M', v: ['46.89', '0.378', '30.88', '46.52', '53.07', '68.02'], pub: { 5: '71.30' } },
      bestTeacher,
      { kind: 'oursHead', name: 'Ours-B', backbone: 'DINOv3-B', from: OURS_TEACHERS, params: '86M + 55M' },
      { kind: 'ours', name: 'best-teacher embedding', v: ['49.02', '0.364', '27.20', '67.38', '55.81', '75.44'], u: [1, 2, 5], mk: BEST_MK },
      { kind: 'ours', name: 'optimized embedding', v: ['49.15', '0.361', '27.19', '67.59', '56.24', '75.89'], b: [1, 2, 5], u: [0, 3, 4] },
    ],
    L: [
      { name: 'DINOv2-L w. reg.', params: '300M', v: ['47.10', '0.401', '32.94', '54.02', '57.55', '72.86'] },
      { name: 'DINOv3-L', teacher: 'dinov3_l', params: '300M', v: ['52.12', '0.357', '29.23', '54.28', '61.54', '74.23'], b: [4] },
      { name: 'SigLIP2-L', teacher: 'siglip2_l', params: '303M', v: ['40.15', '0.511', '38.55', '33.81', '41.04', '81.72'], b: [5], pub: { 5: '82.50' } },
      { name: 'Depth Anything 2-L', teacher: 'da2_l', params: '300M', v: ['48.20', '0.348', '28.44', '53.70', '54.47', '67.52'] },
      { name: 'VGGT-Ω', teacher: 'vggt_omega', params: '300M', v: ['49.28', '0.292', '25.30', '51.61', '54.57', '66.57'], b: [1, 2] },
      { name: 'RADIOv2.5-L', params: '320M', v: ['50.44', '0.366', '31.28', '50.79', '56.87', '77.94'], pub: { 5: '78.22' }, gap: true },
      { name: 'C-RADIOv3-L', params: '320M', v: ['49.54', '0.364', '31.65', '52.39', '56.99', '77.94'], pub: { 5: '79.95' } },
      bestTeacher,
      { kind: 'oursHead', name: 'Ours-L', backbone: 'DINOv3-L', from: OURS_TEACHERS, params: '300M + 56M' },
      { kind: 'ours', name: 'best-teacher embedding', v: ['52.44', '0.316', '25.65', '69.74', '60.18', '78.37'], u: [0, 1, 3], mk: BEST_MK },
      { kind: 'ours', name: 'optimized embedding', v: ['52.58', '0.318', '25.48', '69.88', '60.27', '78.38'], b: [0, 3], u: [2, 4, 5] },
    ],
  }

  window.FeatMode = { teachers, photos, mapSrc, inputSrc, mountViewer, tasks, table, reducedMotion }
})()
