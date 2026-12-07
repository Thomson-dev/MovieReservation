import { Component, lazy, Suspense, type ReactNode } from 'react'
// "import type" is erased at build time, so this does NOT pull three.js into the main bundle.
import type { SeatView3DProps } from './SeatView3D'

// lazy(): the 3D code (three.js is several hundred KB) is split into its own file and
// only downloaded when this panel first renders, i.e. on the seat picker page.
const SeatView3D = lazy(() => import('./SeatView3D'))

const frame = 'h-[300px] rounded-md border border-white/15 sm:h-[380px] lg:h-[460px]'

// If WebGL is unavailable (old device, disabled GPU) or the download fails, show a note
// instead of breaking the whole page. The 2D seat map still works either way.
class ThreeDErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (this.state.failed) {
      return (
        <p className="rounded-md border border-white/15 px-5 py-4 text-sm text-muted">
          The 3D view isn't available on this device. You can still pick seats on the map below.
        </p>
      )
    }
    return this.props.children
  }
}

export function SeatView3DPanel(props: SeatView3DProps) {
  return (
    <ThreeDErrorBoundary>
      <Suspense
        fallback={
          <div className={`${frame} flex animate-pulse items-center justify-center bg-white/[0.03]`} aria-busy="true">
            <span className="font-mono text-[10px] tracking-[0.25em] text-muted">LOADING 3D VIEW…</span>
          </div>
        }
      >
        <SeatView3D {...props} />
      </Suspense>
    </ThreeDErrorBoundary>
  )
}
