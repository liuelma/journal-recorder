'use client'
import { useState, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import WaveformVisualizer from '@/components/WaveformVisualizer'

type Stage = 'idle' | 'recording' | 'transcribing' | 'generating' | 'saving' | 'done' | 'error'

const STAGE_LABELS: Record<string, string> = {
  transcribing: 'Transcribing audio…',
  generating: 'Generating smart summary…',
  saving: 'Saving entry…',
}

export default function RecordPage() {
  const router = useRouter()
  const [stage, setStage] = useState<Stage>('idle')
  const [duration, setDuration] = useState(0)
  const [error, setError] = useState('')
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null)

  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<ReturnType<typeof setInterval>>()
  const streamRef = useRef<MediaStream | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)

  const startRecording = useCallback(async () => {
    setError('')
    setDuration(0)
    chunksRef.current = []

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream

      // Waveform analyser
      const audioCtx = new AudioContext()
      audioCtxRef.current = audioCtx
      const source = audioCtx.createMediaStreamSource(stream)
      const analyserNode = audioCtx.createAnalyser()
      analyserNode.fftSize = 256
      source.connect(analyserNode)
      setAnalyser(analyserNode)

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : 'audio/webm'

      const recorder = new MediaRecorder(stream, { mimeType })
      recorderRef.current = recorder
      recorder.ondataavailable = e => { if (e.data.size > 0) chunksRef.current.push(e.data) }
      recorder.start(250)

      setStage('recording')
      timerRef.current = setInterval(() => setDuration(d => d + 1), 1000)
    } catch (err: any) {
      setError('Microphone access denied. Please allow microphone access and try again.')
    }
  }, [])

  const stopAndProcess = useCallback(async () => {
    clearInterval(timerRef.current)
    const recorder = recorderRef.current
    if (!recorder) return

    await new Promise<void>(resolve => {
      recorder.onstop = () => resolve()
      recorder.stop()
    })

    streamRef.current?.getTracks().forEach(t => t.stop())
    audioCtxRef.current?.close()
    setAnalyser(null)

    const blob = new Blob(chunksRef.current, { type: 'audio/webm' })
    await processAudio(blob, duration)
  }, [duration])

  async function processAudio(blob: Blob, dur: number) {
    let entryId: string | null = null
    try {
      // 1. Create pending entry
      setStage('transcribing')
      const createRes = await fetch('/api/entries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Processing…', audio_duration: dur }),
      })
      const createData = await createRes.json()
      entryId = createData.id

      // 2. Transcribe
      const form = new FormData()
      form.append('audio', blob, 'recording.webm')
      const transcribeRes = await fetch('/api/transcribe', { method: 'POST', body: form })
      if (!transcribeRes.ok) {
        const { error } = await transcribeRes.json()
        throw new Error(error)
      }
      const { transcript, filename } = await transcribeRes.json()

      // 3. Generate summary
      setStage('generating')
      const processRes = await fetch('/api/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript }),
      })
      if (!processRes.ok) {
        const { error } = await processRes.json()
        throw new Error(error)
      }
      const { title, bullets, keywords, category, language, advice } = await processRes.json()

      // 4. Save completed entry
      setStage('saving')
      await fetch(`/api/entries/${entryId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'complete',
          title,
          raw_transcript: transcript,
          bullets,
          keywords,
          category,
          language,
          advice,
          audio_file_path: filename,
        }),
      })

      setStage('done')
      setTimeout(() => router.push(`/journal/${entryId}`), 800)
    } catch (err: any) {
      const message = err.message ?? 'Something went wrong'
      setError(message)
      setStage('error')
      // Mark the entry as failed so it doesn't stay stuck as "pending"
      if (entryId) {
        fetch(`/api/entries/${entryId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'fail', error: message }),
        }).catch(() => {})
      }
    }
  }

  const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

  return (
    <div className="flex flex-col items-center justify-center min-h-screen gap-8 px-6">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-ink">Record a Thought</h1>
        <p className="text-ink-muted text-sm mt-1">Speak freely — your summary will be generated automatically</p>
      </div>

      <WaveformVisualizer analyser={analyser} isActive={stage === 'recording'} />

      {stage === 'recording' && (
        <p className="text-2xl font-mono text-ink-muted tabular-nums">{fmt(duration)}</p>
      )}

      {(['transcribing', 'generating', 'saving'] as Stage[]).includes(stage) && (
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-ink-muted">{STAGE_LABELS[stage]}</p>
        </div>
      )}

      {stage === 'done' && (
        <p className="text-green-600 font-medium">✓ Entry saved! Redirecting…</p>
      )}

      {error && (
        <div className="card p-4 border-red-100 bg-red-50 text-red-700 text-sm max-w-sm text-center">
          {error}
        </div>
      )}

      {(stage === 'idle' || stage === 'recording' || stage === 'error') && (
        <button
          onClick={stage === 'recording' ? stopAndProcess : startRecording}
          className={`w-20 h-20 rounded-full flex items-center justify-center shadow-lg transition-all ${
            stage === 'recording'
              ? 'bg-red-500 hover:bg-red-600 scale-110'
              : 'bg-brand-600 hover:bg-brand-700'
          }`}
        >
          {stage === 'recording' ? (
            <span className="w-6 h-6 bg-white rounded-sm" />
          ) : (
            <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
            </svg>
          )}
        </button>
      )}

      <p className="text-xs text-ink-subtle">
        {stage === 'idle' && 'Tap to start recording'}
        {stage === 'recording' && 'Tap to stop and generate summary'}
      </p>
    </div>
  )
}
