'use client'
import { useEffect, useRef } from 'react'

interface Props {
  analyser: AnalyserNode | null
  isActive: boolean
}

export default function WaveformVisualizer({ analyser, isActive }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rafRef = useRef<number>()

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')!

    const BAR_COUNT = 40
    const bars = new Array(BAR_COUNT).fill(0.05)

    function draw() {
      ctx.clearRect(0, 0, canvas!.width, canvas!.height)
      const w = canvas!.width
      const h = canvas!.height
      const barW = (w / BAR_COUNT) * 0.6
      const gap = (w / BAR_COUNT) * 0.4

      if (analyser && isActive) {
        const data = new Uint8Array(analyser.frequencyBinCount)
        analyser.getByteFrequencyData(data)
        const step = Math.floor(data.length / BAR_COUNT)
        for (let i = 0; i < BAR_COUNT; i++) {
          bars[i] = Math.max(0.05, data[i * step] / 255)
        }
      } else {
        for (let i = 0; i < BAR_COUNT; i++) {
          bars[i] = Math.max(0.05, bars[i] * 0.92)
        }
      }

      bars.forEach((level, i) => {
        const x = i * (barW + gap) + gap / 2
        const barH = Math.max(4, level * h)
        const y = (h - barH) / 2
        ctx.fillStyle = isActive ? '#0284c7' : '#cbd5e1'
        ctx.beginPath()
        ctx.roundRect(x, y, barW, barH, 2)
        ctx.fill()
      })

      rafRef.current = requestAnimationFrame(draw)
    }

    draw()
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }
  }, [analyser, isActive])

  return (
    <canvas
      ref={canvasRef}
      width={320}
      height={64}
      className="w-full max-w-sm"
    />
  )
}
