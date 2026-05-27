'use client'
import { createContext, useContext, useEffect, useState } from 'react'

export type Theme = 'pearl' | 'warm' | 'sage' | 'slate' | 'midnight' | 'charcoal'

export const THEMES: { id: Theme; label: string; bg: string; accent: string }[] = [
  { id: 'pearl',    label: 'Pearl',    bg: '#f8f9fb', accent: '#0284c7' },
  { id: 'warm',     label: 'Warm',     bg: '#fdf6ed', accent: '#b45309' },
  { id: 'sage',     label: 'Sage',     bg: '#f0f4f0', accent: '#16a34a' },
  { id: 'slate',    label: 'Slate',    bg: '#eef2f7', accent: '#4f46e5' },
  { id: 'midnight', label: 'Midnight', bg: '#0f172a', accent: '#38bdf8' },
  { id: 'charcoal', label: 'Charcoal', bg: '#1a1a1a', accent: '#a3e635' },
]

const ThemeContext = createContext<{
  theme: Theme
  setTheme: (t: Theme) => void
}>({ theme: 'pearl', setTheme: () => {} })

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>('pearl')
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    const stored = localStorage.getItem('journal-theme') as Theme | null
    if (stored && THEMES.some(t => t.id === stored)) {
      setThemeState(stored)
    }
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!mounted) return
    const root = document.documentElement
    if (theme === 'pearl') {
      root.removeAttribute('data-theme')
    } else {
      root.setAttribute('data-theme', theme)
    }
    localStorage.setItem('journal-theme', theme)
  }, [theme, mounted])

  function setTheme(t: Theme) {
    setThemeState(t)
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  return useContext(ThemeContext)
}
