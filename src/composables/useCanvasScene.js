import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useAnimationLoop } from './useAnimationLoop'
import { useCanvasViewport } from './useCanvasViewport'
import { usePointerParallax } from './usePointerParallax'
import { useReducedMotion } from './useReducedMotion'

export function useCanvasScene(canvasRef, { load, create, onFrame }) {
  const ready = ref(false)
  const reducedMotion = useReducedMotion()
  const pointer = usePointerParallax()
  let scene = null

  const { measure } = useCanvasViewport(canvasRef, (w, h, dpr) => {
    scene?.resize(w, h, dpr)
    if (scene && reducedMotion.value) renderOnce()
  })

  const frame = (t) => {
    if (!scene) return
    const { px, py, tx, ty, mx, my, over } = pointer.step()
    const scroll = window.scrollY
    let mouse = null
    if (over && canvasRef.value) {
      const rect = canvasRef.value.getBoundingClientRect()
      mouse = { x: mx - rect.left, y: my - rect.top }
    }
    scene.frame(t, { px, py, tx, ty, mouse, scroll, reduce: reducedMotion.value })
    onFrame?.({ scroll, reduce: reducedMotion.value })
  }
  const { start, renderOnce } = useAnimationLoop(canvasRef, frame, { reducedMotion })

  onMounted(async () => {
    const assets = await load()
    const ctx = canvasRef.value.getContext('2d')
    scene = create(ctx, assets)
    measure()
    ready.value = true
    start()
  })

  onBeforeUnmount(() => scene?.destroy?.())

  return { ready, reducedMotion }
}
