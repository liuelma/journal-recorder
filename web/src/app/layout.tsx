import type { Metadata } from 'next'
import './globals.css'
import Navigation from '@/components/Navigation'
import { ThemeProvider } from '@/lib/theme'

export const metadata: Metadata = {
  title: 'Journal Recorder',
  description: 'Record your thoughts, get smart summaries',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ThemeProvider>
          <div className="min-h-screen flex flex-col">
            <main className="flex-1 pb-20 md:pb-0 md:pl-56">
              {children}
            </main>
            <Navigation />
          </div>
        </ThemeProvider>
      </body>
    </html>
  )
}
