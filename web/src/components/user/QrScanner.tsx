import { CameraOff, Loader2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { BarcodeDetector as DetectorType } from 'barcode-detector/ponyfill'
import { Button } from '@/components/ui/button'

type Problem = 'denied' | 'noCamera' | 'unsupported'
type DetectorClass = typeof DetectorType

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
  return (await import('barcode-detector/ponyfill')).BarcodeDetector
}

// Shows the camera and passes each QR code it reads to onText. Return true when the text was
// accepted: the scanner then stops. Return false to keep looking.
export function QrScanner({ onText }: { onText: (text: string) => boolean }) {
  const { t } = useTranslation()
  const videoRef = useRef<HTMLVideoElement>(null)
  const onTextRef = useRef(onText)
  const [problem, setProblem] = useState<Problem | null>(null)
  const [ready, setReady] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    onTextRef.current = onText
  }, [onText])

  useEffect(() => {
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let stream: MediaStream | undefined

    async function start() {
      setProblem(null)
      setReady(false)
      if (!navigator.mediaDevices?.getUserMedia) return setProblem('unsupported')
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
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

      let detector: DetectorType
      try {
        detector = new (await loadDetector())({ formats: ['qr_code'] })
      } catch {
        return setProblem('unsupported')
      }
      setReady(true)

      const tick = async () => {
        if (stopped) return
        try {
          const found = await detector.detect(video)
          // A QR that is not ours is ignored: keep looking, a little slower so the message is readable
          if (found[0]?.rawValue) {
            if (onTextRef.current(found[0].rawValue)) return
            timer = setTimeout(tick, 800)
            return
          }
        } catch {
          /* a frame that cannot be read is skipped */
        }
        timer = setTimeout(tick, 200)
      }
      void tick()
    }

    void start()
    return () => {
      stopped = true
      clearTimeout(timer)
      stream?.getTracks().forEach((track) => track.stop())
    }
  }, [attempt])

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
    <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-black">
      <video ref={videoRef} muted playsInline className="size-full object-cover" aria-label={t('user.scan.title')} />
      {/* Frame that shows where to aim */}
      <div className="pointer-events-none absolute inset-[18%] rounded-2xl border-2 border-white/80 shadow-[0_0_0_999px_rgb(0_0_0/0.35)]" />
      {!ready && (
        <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/60 text-sm text-white" role="status">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          {t('user.scan.starting')}
        </div>
      )}
    </div>
  )
}
