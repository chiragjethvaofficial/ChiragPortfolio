const $ = (s, el = document) => el.querySelector(s)
const $$ = (s, el = document) => [...el.querySelectorAll(s)]
const calm = matchMedia('(prefers-reduced-motion: reduce)')

/* Liquid menu: the pill's two edges are separate springs, so it stretches as it
   travels and settles like a drop. It follows the mouse, can be dragged with a
   finger, and glides in from the last page's item after a page change. */
{
  const nav = $('.bar nav'), blob = $('.blob', nav), links = $$('a', nav)
  const now = links.findIndex((a) => a.hasAttribute('aria-current'))
  const edges = (i) => [links[i].offsetLeft, links[i].offsetLeft + links[i].offsetWidth]
  let L = 0, R = 0, vl = 0, vr = 0, tl = 0, tr = 0, raf = 0, last = 0, press = null, dragged = false
  const paint = () => {
    const speed = Math.min(1, (Math.abs(vl) + Math.abs(vr)) / 3000)
    blob.style.width = `${Math.max(20, R - L)}px`
    blob.style.transform = `translate3d(${L}px,0,0) scaleY(${(1 - speed * 0.2 + (press?.on ? 0.1 : 0)).toFixed(3)})`
  }
  const step = (t) => {
    let dt = Math.min(0.032, (t - last) / 1000 || 0.016)
    last = t
    const right = tl + tr > L + R
    for (; dt > 0; dt -= 0.004) {
      const h = Math.min(dt, 0.004), lead = 420, trail = 190 // the front edge is quicker than the back
      vl += ((tl - L) * (right ? trail : lead) - vl * (right ? 22 : 31)) * h
      vr += ((tr - R) * (right ? lead : trail) - vr * (right ? 31 : 22)) * h
      L += vl * h; R += vr * h
    }
    const rest = Math.abs(tl - L) + Math.abs(tr - R) < 0.2 && Math.abs(vl) + Math.abs(vr) < 4
    if (rest) { L = tl; R = tr; vl = vr = 0 }
    paint()
    raf = rest ? 0 : requestAnimationFrame(step)
  }
  const go = (l, r, jump) => {
    tl = l; tr = r
    if (jump || calm.matches) { L = l; R = r; vl = vr = 0; paint() }
    else if (!raf) { last = performance.now(); raf = requestAnimationFrame(step) }
  }
  const light = (i) => { links.forEach((a, n) => a.classList.toggle('lit', n === i)); nav.classList.toggle('away', i !== now && i >= 0) }
  const show = (i) => { blob.style.opacity = i < 0 ? 0 : 1; light(i); if (i >= 0) go(...edges(i)) }
  const place = () => { if (now >= 0) { blob.style.opacity = 1; go(...edges(now), true) } }
  const nearest = (x) => links.reduce((b, a, i) => {
    const d = Math.abs(a.offsetLeft + a.offsetWidth / 2 - x)
    return d < b[1] ? [i, d] : b
  }, [0, 1e9])[0]
  const remember = (i) => { try { sessionStorage.setItem('menu', i) } catch {} }

  place()
  let from = -1
  try { from = Number(sessionStorage.getItem('menu') ?? -1) } catch {}
  if (now >= 0) {
    remember(now)
    if (links[from] && from !== now) { go(...edges(from), true); requestAnimationFrame(() => show(now)) }
  }
  document.fonts?.ready.then(() => { if (!raf) place() })
  addEventListener('resize', place)
  // Coming back with the browser's Back button restores the page as it was left.
  addEventListener('pageshow', (e) => { if (e.persisted) { press = null; blob.classList.remove('held'); light(-1); place(); remember(now) } })

  links.forEach((a, i) => {
    a.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !press) show(i) })
    a.addEventListener('focus', () => { if (a.matches(':focus-visible')) show(i) })
    a.addEventListener('blur', () => show(now))
    a.addEventListener('click', (e) => { if (dragged) { e.preventDefault(); dragged = false } })
  })
  nav.addEventListener('pointerleave', () => { if (!press) show(now) })
  nav.addEventListener('pointerdown', (e) => {
    if (e.button) return
    dragged = false
    press = { x: e.clientX, on: false, i: -1 }
  })
  addEventListener('pointermove', (e) => {
    if (!press) return
    if (!press.on && Math.abs(e.clientX - press.x) < 8) return
    if (!press.on) { press.on = true; blob.style.opacity = 1; blob.classList.add('held') }
    const box = nav.getBoundingClientRect(), x = e.clientX - box.left
    press.i = nearest(x)
    const w = links[press.i].offsetWidth, l = Math.min(box.width - w - 6, Math.max(6, x - w / 2))
    light(press.i)
    go(l, l + w)
  })
  const release = (e) => {
    if (!press) return
    const { on, i } = press
    press = null
    blob.classList.remove('held')
    if (!on) return
    dragged = true
    setTimeout(() => { dragged = false }, 60)
    if (e.type === 'pointercancel' || i === now) return show(now)
    show(i)
    setTimeout(() => { location.href = links[i].href }, calm.matches ? 0 : 180)
  }
  addEventListener('pointerup', release)
  addEventListener('pointercancel', release)

  /* The glass bends what is behind its rim, like a thick lens. Only Chromium
     browsers can do this to a page's background; others keep the frosted look. */
  if (/Chrom(e|ium)\//.test(navigator.userAgent) && !matchMedia('(prefers-reduced-transparency: reduce)').matches) {
    const holder = document.createElement('div')
    holder.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden'
    holder.setAttribute('aria-hidden', 'true')
    document.body.append(holder)
    const lens = (el, id) => {
      const w = el.offsetWidth, h = el.offsetHeight
      if (!w || !h) return ''
      const cv = document.createElement('canvas')
      cv.width = w; cv.height = h
      const c = cv.getContext('2d'), im = c.createImageData(w, h), rad = h / 2, rim = Math.min(20, rad)
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const px = x + 0.5, py = y + 0.5
        const dx = px - Math.min(w - rad, Math.max(rad, px)), dy = py - rad, d = Math.hypot(dx, dy) || 1
        const k = Math.min(1, Math.max(0, 1 - (rad - d) / rim)) ** 2.2, n = (y * w + x) * 4
        im.data[n] = 128 - (dx / d) * k * 127
        im.data[n + 1] = 128 - (dy / d) * k * 127
        im.data[n + 2] = 128
        im.data[n + 3] = 255
      }
      c.putImageData(im, 0, 0)
      return `<filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="2.5" result="b"/><feImage href="${cv.toDataURL()}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m"/><feDisplacementMap in="b" in2="m" scale="56" xChannelSelector="R" yChannelSelector="G"/></filter>`
    }
    const targets = [[$('.glass', nav), 'lens-menu'], [$('.find'), 'lens-find'], [$('.mark'), 'lens-mark']]
    const fit = () => {
      holder.innerHTML = `<svg width="0" height="0">${targets.map(([el, id]) => lens(el, id)).join('')}</svg>`
      targets.forEach(([el, id]) => { el.style.backdropFilter = `url(#${id}) saturate(1.7) brightness(.78)` })
    }
    fit()
    document.fonts?.ready.then(fit)
    let w = innerWidth
    addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; fit() } })
  }
}

/* Sections rise in as they arrive */
{
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('in-view'); io.unobserve(e.target) }
  }), { rootMargin: '0px 0px -8% 0px' })
  $$('.rise').forEach((el) => io.observe(el))
}

/* Time in Surat, as text and on the watch */
{
  const surat = () => new Date(Date.now() + 330 * 60000) // read with getUTC*: UTC+5:30
  const two = (n) => String(n).padStart(2, '0')
  const text = () => { const d = surat(); $$('[data-clock]').forEach((el) => { el.textContent = `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}` }) }
  text()
  setInterval(text, 5000)
  const svg = $('.watch svg')
  if (svg) {
    let t = ''
    for (let i = 0; i < 60; i++) {
      const five = i % 5 === 0
      t += `<line x1="100" y1="${five ? 24 : 21}" x2="100" y2="${five ? 37 : 25}" stroke="${five ? '#f2f2f3' : '#77777f'}" stroke-width="${five ? 3.4 : 0.8}" stroke-linecap="round" transform="rotate(${i * 6} 100 100)"/>`
    }
    $('#ticks').innerHTML = t
    $('#day').textContent = surat().getUTCDate()
    const turn = (id, a) => $(id).setAttribute('transform', `rotate(${a} 100 100)`)
    const tick = () => {
      const d = surat(), s = d.getUTCSeconds(), m = d.getUTCMinutes() + s / 60, h = d.getUTCHours() + m / 60
      turn('#hh', h * 30); turn('#mm', m * 6); turn('#ss', s * 6)
    }
    tick()
    setInterval(tick, 1000)
  }
}

/* Dotted globe: turns slowly, drag to spin */
{
  const cv = $('.globe canvas')
  if (cv && window.LAND) {
    const pts = []
    LAND.split(',').forEach((row, r) => {
      const lat = ((84 - r * 2) * Math.PI) / 180
      const n = Math.max(1, Math.round(180 * Math.cos(lat)))
      const bits = [...row].map((c) => parseInt(c, 32).toString(2).padStart(5, '0')).join('')
      for (let i = 0; i < n; i++) if (bits[i] === '1') pts.push([Math.sin(lat), Math.cos(lat), ((-180 + (360 * i) / n) * Math.PI) / 180])
    })
    const S = 420, R = 200, dpr = Math.min(2, devicePixelRatio || 1)
    cv.width = cv.height = S * dpr
    const c = cv.getContext('2d')
    c.scale(dpr, dpr)
    const tilt = 0.12, home = (72.83 * Math.PI) / 180, homeLat = (21.17 * Math.PI) / 180
    let lon = home, drag = null, seen = false, timer = 0
    const put = (sl, cl, l) => {
      const a = l - lon, x = cl * Math.sin(a), z0 = cl * Math.cos(a)
      return [S / 2 + R * x, S / 2 - R * (sl * Math.cos(tilt) - z0 * Math.sin(tilt)), z0 * Math.cos(tilt) + sl * Math.sin(tilt)]
    }
    const draw = () => {
      c.clearRect(0, 0, S, S)
      const g = c.createRadialGradient(S / 2, S / 2 - 90, 20, S / 2, S / 2, R)
      g.addColorStop(0, '#1c1c20'); g.addColorStop(1, '#0d0d0f')
      c.fillStyle = g
      c.beginPath(); c.arc(S / 2, S / 2, R, 0, 7); c.fill()
      c.strokeStyle = '#33333a'; c.stroke()
      c.fillStyle = '#d9d9df'
      for (const p of pts) {
        const [x, y, z] = put(p[0], p[1], p[2])
        if (z < 0.04) continue
        c.globalAlpha = 0.18 + 0.72 * z
        c.fillRect(x - 0.9, y - 0.9, 1.8, 1.8)
      }
      c.globalAlpha = 1
      const [x, y, z] = put(Math.sin(homeLat), Math.cos(homeLat), home)
      if (z > 0) {
        c.fillStyle = '#93b7ff44'; c.beginPath(); c.arc(x, y, 12, 0, 7); c.fill()
        c.fillStyle = '#93b7ff'; c.beginPath(); c.arc(x, y, 5.5, 0, 7); c.fill()
      }
    }
    // Sways around India rather than turning its back on it.
    let phase = 0
    const step = () => {
      if (!drag) { phase += 0.012; lon += (home + Math.sin(phase) * 0.45 - lon) * 0.05 }
      draw()
    }
    const run = () => { clearInterval(timer); if (seen && !calm.matches && !document.hidden) timer = setInterval(step, 40) }
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; run() }).observe(cv)
    document.addEventListener('visibilitychange', run)
    cv.addEventListener('pointerdown', (e) => { drag = [e.clientX, lon]; cv.setPointerCapture(e.pointerId) })
    cv.addEventListener('pointermove', (e) => { if (drag) { lon = drag[1] - (e.clientX - drag[0]) / R; draw() } })
    for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { drag = null })
    draw()
  }
}

/* Timeline line fills as you read */
{
  const tl = $('.time')
  if (tl) {
    const go = () => {
      const b = tl.getBoundingClientRect()
      tl.style.setProperty('--p', Math.min(1, Math.max(0, (innerHeight * 0.6 - b.top) / b.height)).toFixed(3))
    }
    addEventListener('scroll', go, { passive: true })
    go()
  }
}

/* Work reel: on large screens scrolling down moves the apps sideways.
   On phones, tablets and with reduced motion it is a row you swipe. */
{
  const reel = $('.reel')
  if (reel) {
    const stick = $('.stick', reel), track = $('.track', reel)
    const wide = matchMedia('(min-width: 1000px) and (min-height: 640px) and (hover: hover) and (prefers-reduced-motion: no-preference)')
    let dist = 0
    const move = () => {
      if (!dist) return
      const p = Math.min(1, Math.max(0, -reel.getBoundingClientRect().top / dist))
      track.style.transform = `translate3d(${-p * dist}px,0,0)`
    }
    const setup = () => {
      reel.classList.toggle('pinned', wide.matches)
      reel.style.height = track.style.transform = ''
      dist = 0
      if (!wide.matches) return
      dist = Math.max(0, track.scrollWidth - document.documentElement.clientWidth)
      reel.style.height = `${innerHeight + dist}px`
      move()
    }
    addEventListener('scroll', move, { passive: true })
    let w = 0
    // Phones fire resize when the address bar hides: only react when the width or mode changes.
    addEventListener('resize', () => { if (wide.matches || innerWidth !== w) { w = innerWidth; setup() } })
    track.addEventListener('focusin', (e) => {
      stick.scrollLeft = 0
      if (dist && e.target.matches(':focus-visible')) scrollTo({ top: reel.offsetTop + Math.min(dist, Math.max(0, e.target.offsetLeft - 80)) })
    })
    $$('.arrows button', reel).forEach((b, i) => b.addEventListener('click', () => {
      track.scrollBy({ left: (i ? 1 : -1) * (track.firstElementChild.offsetWidth + 20), behavior: calm.matches ? 'auto' : 'smooth' })
    }))
    setup()
  }
}

/* Search: button, Ctrl/Cmd+K or "/" */
{
  const dlg = $('dialog'), input = $('dialog input'), list = $('dialog ul'), root = document.body.dataset.root
  let on = 0
  const render = () => {
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean)
    const hits = SEARCH.filter((x) => words.every((w) => `${x.t} ${x.k} ${x.w || ''}`.toLowerCase().includes(w))).slice(0, 12)
    on = 0
    list.replaceChildren(...hits.map((x, i) => {
      const li = document.createElement('li'), a = document.createElement('a'), k = document.createElement('span')
      a.href = /^(https?|mailto):/.test(x.u) ? x.u : root + x.u
      if (!i) a.className = 'on'
      if (x.i) { const im = new Image(); im.src = root + x.i; im.alt = ''; a.append(im) }
      k.textContent = x.k
      a.append(x.t, k)
      li.append(a)
      return li
    }))
    if (!hits.length) { const li = document.createElement('li'); li.className = 'none'; li.textContent = 'Nothing matches. Try an app name or a skill, like “maps”.'; list.append(li) }
  }
  const open = () => { if (dlg.open) return; input.value = ''; render(); dlg.showModal(); input.focus() }
  $('.find').addEventListener('click', open)
  $('dialog .q button').addEventListener('click', () => dlg.close())
  dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('a')) dlg.close() })
  input.addEventListener('input', render)
  input.addEventListener('keydown', (e) => {
    const as = $$('a', list)
    if (e.key === 'Enter') { e.preventDefault(); as[on]?.click() }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' || !as.length) return
    e.preventDefault()
    as[on].className = ''
    on = (on + (e.key === 'ArrowDown' ? 1 : -1) + as.length) % as.length
    as[on].className = 'on'
    as[on].scrollIntoView({ block: 'nearest' })
  })
  addEventListener('keydown', (e) => {
    if ((e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !e.target.closest('input,textarea'))) { e.preventDefault(); open() }
  })
}

/* Contact form: a static site can't receive messages, so this opens the
   visitor's own email app with everything filled in. */
{
  const form = $('form.card')
  if (form) {
    const said = $('#said'), to = form.dataset.to
    form.addEventListener('submit', (e) => {
      e.preventDefault()
      const d = new FormData(form)
      location.href = `mailto:${to}?subject=${encodeURIComponent(`${d.get('kind')}: enquiry from ${d.get('name')}`)}&body=${encodeURIComponent(`${d.get('message')}\n\n${d.get('name')}`)}`
      said.textContent = `Your email app should open with this message. If it doesn’t, write to ${to}.`
    })
    $('#copy').addEventListener('click', async (e) => {
      try {
        await navigator.clipboard.writeText(to)
        e.target.textContent = 'Copied'
        setTimeout(() => { e.target.textContent = 'Copy address' }, 2000)
      } catch { e.target.textContent = 'Select the address to copy it' }
    })
  }
}
