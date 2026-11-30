const SECONDS_PER_SCREEN = 3.5
const HOLD_MS = 1500
const IDLE_MS = 2500

function autoScroll(screen) {
  let pos = screen.scrollTop
  let dir = 1
  let holdUntil = performance.now() + HOLD_MS
  let idleUntil = 0
  let hovering = false
  let visible = false
  let last = 0
  let frame = 0

  const tick = (now) => {
    frame = 0
    if (!visible) return
    const dt = last ? Math.min(now - last, 100) : 0
    last = now
    const max = screen.scrollHeight - screen.clientHeight
    if (!hovering && now >= idleUntil && now >= holdUntil && max > 0) {
      pos += (dir * dt * screen.clientHeight) / (SECONDS_PER_SCREEN * 1000)
      if ((dir > 0 && pos >= max) || (dir < 0 && pos <= 0)) {
        pos = Math.min(Math.max(pos, 0), max)
        dir = -dir
        holdUntil = now + HOLD_MS
      }
      screen.scrollTop = pos
    }
    frame = requestAnimationFrame(tick)
  }

  const start = () => {
    if (!frame) {
      last = 0
      frame = requestAnimationFrame(tick)
    }
  }

  const userTook = () => {
    idleUntil = performance.now() + IDLE_MS
  }

  screen.addEventListener('scroll', () => {
    if (Math.abs(screen.scrollTop - pos) < 2) return
    pos = screen.scrollTop
    userTook()
  }, { passive: true })
  screen.addEventListener('pointerenter', () => { hovering = true })
  screen.addEventListener('pointerleave', () => { hovering = false; userTook() })
  screen.addEventListener('focus', () => { hovering = true })
  screen.addEventListener('blur', () => { hovering = false; userTook() })
  screen.addEventListener('touchstart', userTook, { passive: true })

  new IntersectionObserver((entries) => {
    visible = entries.at(-1).isIntersecting
    if (visible) start()
  }).observe(screen)
}

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.querySelectorAll('.device.is-scrolling .device-screen').forEach(autoScroll)
}
