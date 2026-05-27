'use client'
import Link from 'next/link'

const features = [
  {
    icon: '🎙️',
    title: 'Just speak',
    body: 'Press record, talk freely. No typing, no formatting. Your words, captured exactly as they come.',
  },
  {
    icon: '✦',
    title: 'AI distills the signal',
    body: 'Claude reads your transcript and pulls out what matters — tasks, feelings, ideas — with a wise reflection tailored to your mood.',
  },
  {
    icon: '🌍',
    title: 'Any language',
    body: 'Journal in English, Mandarin, Spanish, French — whatever feels natural. Transcription and summaries follow your language.',
  },
  {
    icon: '📸',
    title: 'Capture the vibe',
    body: 'Attach photos or short clips alongside your words to build a richer, more vivid record of each moment.',
  },
  {
    icon: '🗓️',
    title: 'Timeline & Calendar',
    body: 'Browse your entries by date, see patterns over months, and trace how your thoughts evolve across time.',
  },
  {
    icon: '🔒',
    title: 'Stays on your machine',
    body: 'All data lives in a local SQLite database. Nothing is uploaded to any cloud. API calls go only to OpenAI and Anthropic.',
  },
]

const steps = [
  { num: '01', label: 'Record', desc: 'Hit the mic and speak for as long as you like' },
  { num: '02', label: 'Transcribe', desc: 'Whisper turns your audio into text instantly' },
  { num: '03', label: 'Reflect', desc: 'Claude summarises and offers a thought for you' },
]

export default function LandingPage() {
  return (
    <div className="min-h-screen">

      {/* ── Hero ── */}
      <section className="relative flex flex-col items-center justify-center text-center px-6 pt-24 pb-20 overflow-hidden">
        {/* Subtle radial glow */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: 'radial-gradient(ellipse 70% 50% at 50% 0%, var(--accent-light) 0%, transparent 70%)',
            opacity: 0.6,
          }}
        />

        <span
          className="relative inline-block text-xs font-semibold tracking-widest uppercase mb-6 px-3 py-1.5 rounded-full"
          style={{ backgroundColor: 'var(--accent-light)', color: 'var(--accent)' }}
        >
          Your personal voice journal
        </span>

        <h1
          className="relative font-display text-5xl md:text-7xl font-semibold leading-tight max-w-3xl mb-6"
          style={{ color: 'var(--text)' }}
        >
          Speak your mind.
          <br />
          <span style={{ color: 'var(--accent)' }}>Let AI do the rest.</span>
        </h1>

        <p
          className="relative text-lg md:text-xl max-w-xl mb-10 leading-relaxed"
          style={{ color: 'var(--text-muted)' }}
        >
          Record voice memos, get instant transcripts, and receive thoughtful AI summaries — in any language, on your own machine.
        </p>

        <div className="relative flex flex-col sm:flex-row gap-3 items-center">
          <Link href="/record" className="btn-primary text-base px-7 py-3 rounded-2xl shadow-soft">
            Start recording
          </Link>
          <Link
            href="/journal"
            className="btn-secondary text-base px-7 py-3 rounded-2xl"
          >
            View journal
          </Link>
        </div>
      </section>

      {/* ── How it works ── */}
      <section className="max-w-4xl mx-auto px-6 py-16">
        <h2
          className="font-display text-3xl font-semibold text-center mb-12"
          style={{ color: 'var(--text)' }}
        >
          How it works
        </h2>
        <div className="grid md:grid-cols-3 gap-6">
          {steps.map((s, i) => (
            <div
              key={s.num}
              className="relative card p-7 text-center overflow-hidden"
            >
              <div
                className="absolute top-4 right-4 font-display text-5xl font-bold opacity-[0.06]"
                style={{ color: 'var(--text)' }}
              >
                {s.num}
              </div>
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center text-xl mx-auto mb-4"
                style={{ backgroundColor: 'var(--accent-light)' }}
              >
                {i === 0 ? '🎙️' : i === 1 ? '📝' : '✦'}
              </div>
              <h3
                className="font-semibold text-lg mb-2"
                style={{ color: 'var(--text)' }}
              >
                {s.label}
              </h3>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                {s.desc}
              </p>
              {i < 2 && (
                <div
                  className="hidden md:block absolute top-1/2 -right-3 -translate-y-1/2 text-xl z-10"
                  style={{ color: 'var(--text-subtle)' }}
                >
                  →
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* ── Features ── */}
      <section
        className="py-16"
        style={{ backgroundColor: 'var(--surface-2)' }}
      >
        <div className="max-w-5xl mx-auto px-6">
          <h2
            className="font-display text-3xl font-semibold text-center mb-12"
            style={{ color: 'var(--text)' }}
          >
            Everything you need, nothing you don't
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {features.map(f => (
              <div key={f.title} className="card p-6">
                <span className="text-2xl mb-4 block">{f.icon}</span>
                <h3
                  className="font-semibold mb-2"
                  style={{ color: 'var(--text)' }}
                >
                  {f.title}
                </h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  {f.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="text-center px-6 py-20">
        <h2
          className="font-display text-4xl font-semibold mb-4"
          style={{ color: 'var(--text)' }}
        >
          Ready to start?
        </h2>
        <p className="mb-8 text-lg" style={{ color: 'var(--text-muted)' }}>
          Your first entry is one tap away.
        </p>
        <Link href="/record" className="btn-primary text-base px-10 py-3.5 rounded-2xl shadow-soft">
          Open the recorder →
        </Link>
      </section>

    </div>
  )
}
