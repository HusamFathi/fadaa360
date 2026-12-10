import { CameraOff, Flashlight, FlashlightOff, Loader2, ZoomIn, ZoomOut } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { BarcodeDetector as DetectorType } from 'barcode-detector/ponyfill'
import zxingWasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'

type Problem = 'denied' | 'noCamera' | 'unsupported' | 'engine' | 'scanError'
type DetectorClass = typeof DetectorType

// Camera features that browsers have but TypeScript's DOM types do not list yet
type ZoomRange = { min: number; max: number; step: number }
type CameraCapabilities = MediaTrackCapabilities & { torch?: boolean; zoom?: ZoomRange }

// Chrome on Android has a native detector. Everywhere else the ponyfill (ZXing, WebAssembly) is
// loaded only when the scanner opens, so the main bundle stays small.
async function loadDetector(): Promise<DetectorClass> {
  const native = (window as unknown as { BarcodeDetector?: DetectorClass }).BarcodeDetector
  if (native) {
    try {
      if ((await native.getSupportedFormats()).includes('qr_code')) return native
    } catch {
      /* fall through to the ponyfill */
    }
  }
  // The decoder engine (WebAssembly) is served from this site. By default the library downloads it from a
  // public CDN, and when that download failed the scanner looked at the camera forever without a word.
  const ponyfill = await import('barcode-detector/ponyfill')
  await ponyfill.prepareZXingModule({
    overrides: {
      locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? zxingWasmUrl : prefix + path),
    },
    fireImmediately: true,
  })
  return ponyfill.BarcodeDetector
}

// After this long without reading anything, tell the person what to try
const HELP_AFTER_MS = 7000
// This many failed frames in a row means the scanner itself is broken, not that there is no QR code
const MAX_FAILED_FRAMES = 20

// Shows the camera and passes each QR code it reads to onText. Return true when the text was
// accepted: the scanner then stops. Return false to keep looking.
export function QrScanner({ onText }: { onText: (text: string) => boolean }) {
  const { t } = useTranslation()
  const videoRef = useRef<HTMLVideoElement>(null)
  const onTextRef = useRef(onText)
  const [problem, setProblem] = useState<Problem | null>(null)
  const [ready, setReady] = useState(false)
  const [loadingEngine, setLoadingEngine] = useState(false)
  const [needsHelp, setNeedsHelp] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const trackRef = useRef<MediaStreamTrack | null>(null)
  const [torchOn, setTorchOn] = useState(false)
  // The flash button is always there; if the phone or browser refuses the flash we say so
  const [flashFailed, setFlashFailed] = useState(false)
  // The zoom slider appears on phones whose camera can zoom (most Android phones in Chrome)
  const [zoomRange, setZoomRange] = useState<ZoomRange | null>(null)
  const [zoom, setZoom] = useState(1)

  useEffect(() => {
    onTextRef.current = onText
  }, [onText])

  useEffect(() => {
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let helpTimer: ReturnType<typeof setTimeout> | undefined
    let stream: MediaStream | undefined

    async function start() {
      setProblem(null)
      setReady(false)
      setLoadingEngine(false)
      setNeedsHelp(false)
      setTorchOn(false)
      setFlashFailed(false)
      setZoomRange(null)
      if (!navigator.mediaDevices?.getUserMedia) return setProblem('unsupported')
      try {
        // Ask for a sharp picture: a QR code on a screen a few meters away needs the pixels
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        })
      } catch (e) {
        const name = (e as DOMException).name
        return setProblem(name === 'NotFoundError' || name === 'OverconstrainedError' ? 'noCamera' : 'denied')
      }
      const video = videoRef.current
      if (stopped || !video) return stream.getTracks().forEach((track) => track.stop())
      video.srcObject = stream
      await video.play().catch(() => undefined)

      // Keep refocusing while the phone moves (not every phone allows it), and see if the camera can zoom
      const track = stream.getVideoTracks()[0]
      trackRef.current = track ?? null
      if (track) {
        const caps = (track.getCapabilities?.() ?? {}) as CameraCapabilities
        await track
          .applyConstraints({ advanced: [{ focusMode: 'continuous' }] } as unknown as MediaTrackConstraints)
          .catch(() => undefined)
        if (!stopped && caps.zoom && caps.zoom.max > caps.zoom.min) {
          const current = (track.getSettings() as { zoom?: number }).zoom
          setZoomRange(caps.zoom)
          setZoom(current ?? caps.zoom.min)
        }
      }

      let detector: DetectorType
      setLoadingEngine(true)
      try {
        detector = new (await loadDetector())({ formats: ['qr_code'] })
      } catch {
        // The decoder could not be loaded: say so, with a way to try again
        return stopped ? undefined : setProblem('engine')
      }
      if (stopped) return
      setLoadingEngine(false)
      setReady(true)
      helpTimer = setTimeout(() => setNeedsHelp(true), HELP_AFTER_MS)
      let failedFrames = 0

      const tick = async () => {
        if (stopped) return
        try {
          const found = await detector.detect(video)
          failedFrames = 0
          // A QR that is not ours is ignored: keep looking, a little slower so the message is readable
          if (found[0]?.rawValue) {
            if (onTextRef.current(found[0].rawValue)) return
            timer = setTimeout(tick, 800)
            return
          }
        } catch {
          // One bad frame is normal. Many in a row means the scanner cannot work on this phone.
          failedFrames += 1
          if (failedFrames >= MAX_FAILED_FRAMES) return setProblem('scanError')
        }
        timer = setTimeout(tick, 120)
      }
      void tick()
    }

    void start()
    return () => {
      stopped = true
      clearTimeout(timer)
      clearTimeout(helpTimer)
      trackRef.current = null
      stream?.getTracks().forEach((track) => track.stop())
    }
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- `attempt` is a retry counter that only re-runs this effect
  }, [attempt])

  async function toggleTorch() {
    const track = trackRef.current
    if (!track) return
    const next = !torchOn
    try {
      await track.applyConstraints({ advanced: [{ torch: next }] } as unknown as MediaTrackConstraints)
      setTorchOn(next)
      setFlashFailed(false)
    } catch {
      // The phone or browser has no flash control (iPhone Safari, front cameras...)
      setFlashFailed(true)
      setTorchOn(false)
    }
  }

  function changeZoom(value: number) {
    setZoom(value)
    void trackRef.current
      ?.applyConstraints({ advanced: [{ zoom: value }] } as unknown as MediaTrackConstraints)
      .catch(() => undefined)
  }

  if (problem) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed p-6 text-center" role="alert">
        <CameraOff className="size-8 text-muted-foreground" aria-hidden />
        <p className="text-sm text-muted-foreground">{t(`user.scan.${problem}`)}</p>
        {problem !== 'unsupported' && (
          <Button variant="outline" onClick={() => setAttempt((n) => n + 1)}>
            {t('user.scan.retry')}
          </Button>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {/* Square, and as wide as the dialog allows (never taller than the screen); the whole picture is read, not only the frame */}
      <div className="relative mx-auto aspect-square w-full max-w-[min(100%,72svh)] overflow-hidden rounded-xl bg-black">
        <video ref={videoRef} muted playsInline className="size-full object-cover" aria-label={t('user.scan.title')} />
        {/* Frame that shows where to aim */}
        <div className="pointer-events-none absolute inset-[6%] rounded-2xl border-2 border-white/80 shadow-[0_0_0_999px_rgb(0_0_0/0.3)]" />
        {ready && (
          <>
            <Button
              type="button"
              size="icon-lg"
              variant={torchOn ? 'default' : 'secondary'}
              className="absolute end-3 top-3 size-11 rounded-full shadow-md [&_svg:not([class*='size-'])]:size-5"
              aria-label={t(torchOn ? 'user.scan.flashOff' : 'user.scan.flashOn')}
              aria-pressed={torchOn}
              onClick={() => void toggleTorch()}
            >
              {torchOn ? <Flashlight aria-hidden /> : <FlashlightOff aria-hidden />}
            </Button>
            {flashFailed && (
              <p
                className="absolute start-3 top-3 max-w-[60%] rounded-lg bg-black/70 px-3 py-2 text-xs text-white"
                role="status"
              >
                {t('user.scan.flashUnavailable')}
              </p>
            )}
          </>
        )}
        {ready && zoomRange && (
          <div
            dir="ltr"
            className="absolute inset-x-3 bottom-3 flex items-center gap-3 rounded-full bg-black/55 px-4 py-2 text-white"
          >
            <ZoomOut className="size-5 shrink-0" aria-hidden />
            <Slider
              className="py-2"
              aria-label={t('user.scan.zoom')}
              min={zoomRange.min}
              max={zoomRange.max}
              step={zoomRange.step || 0.1}
              value={[zoom]}
              onValueChange={([value]) => changeZoom(value)}
            />
            <ZoomIn className="size-5 shrink-0" aria-hidden />
          </div>
        )}
        {!ready && (
          <div
            className="absolute inset-0 flex items-center justify-center gap-2 bg-black/60 text-sm text-white"
            role="status"
          >
            <Loader2 className="size-4 animate-spin" aria-hidden />
            {t(loadingEngine ? 'user.scan.loadingEngine' : 'user.scan.starting')}
          </div>
        )}
      </div>
      {/* What the scanner is doing, always in words */}
      <p
        className={
          needsHelp ? 'text-center text-sm font-medium text-foreground' : 'text-center text-sm text-muted-foreground'
        }
        role="status"
      >
        {ready
          ? t(needsHelp ? 'user.scan.tryCloser' : 'user.scan.looking')
          : t(loadingEngine ? 'user.scan.loadingEngine' : 'user.scan.starting')}
      </p>
    </div>
  )
}
