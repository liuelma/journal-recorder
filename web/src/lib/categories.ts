export type CategoryConfig = {
  value: string
  label: string
  emoji: string
  color: string     // e.g. 'text-purple-700'
  bg: string        // e.g. 'bg-purple-50 border-purple-200'
  dot: string       // e.g. 'bg-purple-400'
  line: string      // e.g. 'bg-purple-200'
  gradient: string  // e.g. 'bg-gradient-to-r from-purple-300 to-pink-300'
  isDefault?: boolean
}

export const DEFAULT_CATEGORIES: CategoryConfig[] = [
  { value: 'feelings',      label: 'Feelings',      emoji: '💭', color: 'text-purple-700', bg: 'bg-purple-50 border-purple-200',  dot: 'bg-purple-400', line: 'bg-purple-200',  gradient: 'bg-gradient-to-r from-purple-300 to-pink-300',   isDefault: true },
  { value: 'tasks',         label: 'Tasks',         emoji: '✅', color: 'text-blue-700',   bg: 'bg-blue-50 border-blue-200',      dot: 'bg-blue-400',   line: 'bg-blue-200',    gradient: 'bg-gradient-to-r from-blue-300 to-cyan-300',     isDefault: true },
  { value: 'documentation', label: 'Documentation', emoji: '📝', color: 'text-gray-600',   bg: 'bg-gray-50 border-gray-200',      dot: 'bg-gray-400',   line: 'bg-gray-200',    gradient: 'bg-gradient-to-r from-gray-200 to-slate-300',    isDefault: true },
  { value: 'reflection',    label: 'Reflection',    emoji: '🔍', color: 'text-amber-700',  bg: 'bg-amber-50 border-amber-200',    dot: 'bg-amber-400',  line: 'bg-amber-200',   gradient: 'bg-gradient-to-r from-amber-300 to-orange-300',  isDefault: true },
  { value: 'memory',        label: 'Memory',        emoji: '✨', color: 'text-green-700',  bg: 'bg-green-50 border-green-200',    dot: 'bg-green-400',  line: 'bg-green-200',   gradient: 'bg-gradient-to-r from-green-300 to-emerald-300', isDefault: true },
  { value: 'ideas',         label: 'Ideas',         emoji: '💡', color: 'text-yellow-700', bg: 'bg-yellow-50 border-yellow-200',  dot: 'bg-yellow-400', line: 'bg-yellow-200',  gradient: 'bg-gradient-to-r from-yellow-300 to-lime-300',   isDefault: true },
]

// Available color presets for custom categories — all classes referenced explicitly so Tailwind includes them
export const COLOR_PRESETS: { id: string; label: string; color: string; bg: string; dot: string; line: string; gradient: string }[] = [
  { id: 'purple', label: 'Purple', color: 'text-purple-700', bg: 'bg-purple-50 border-purple-200', dot: 'bg-purple-400', line: 'bg-purple-200', gradient: 'bg-gradient-to-r from-purple-300 to-pink-300' },
  { id: 'blue',   label: 'Blue',   color: 'text-blue-700',   bg: 'bg-blue-50 border-blue-200',     dot: 'bg-blue-400',   line: 'bg-blue-200',   gradient: 'bg-gradient-to-r from-blue-300 to-cyan-300' },
  { id: 'gray',   label: 'Gray',   color: 'text-gray-600',   bg: 'bg-gray-50 border-gray-200',     dot: 'bg-gray-400',   line: 'bg-gray-200',   gradient: 'bg-gradient-to-r from-gray-200 to-slate-300' },
  { id: 'amber',  label: 'Amber',  color: 'text-amber-700',  bg: 'bg-amber-50 border-amber-200',   dot: 'bg-amber-400',  line: 'bg-amber-200',  gradient: 'bg-gradient-to-r from-amber-300 to-orange-300' },
  { id: 'green',  label: 'Green',  color: 'text-green-700',  bg: 'bg-green-50 border-green-200',   dot: 'bg-green-400',  line: 'bg-green-200',  gradient: 'bg-gradient-to-r from-green-300 to-emerald-300' },
  { id: 'yellow', label: 'Yellow', color: 'text-yellow-700', bg: 'bg-yellow-50 border-yellow-200', dot: 'bg-yellow-400', line: 'bg-yellow-200', gradient: 'bg-gradient-to-r from-yellow-300 to-lime-300' },
  { id: 'pink',   label: 'Pink',   color: 'text-pink-700',   bg: 'bg-pink-50 border-pink-200',     dot: 'bg-pink-400',   line: 'bg-pink-200',   gradient: 'bg-gradient-to-r from-pink-300 to-rose-300' },
  { id: 'teal',   label: 'Teal',   color: 'text-teal-700',   bg: 'bg-teal-50 border-teal-200',     dot: 'bg-teal-400',   line: 'bg-teal-200',   gradient: 'bg-gradient-to-r from-teal-300 to-cyan-300' },
  { id: 'red',    label: 'Red',    color: 'text-red-700',    bg: 'bg-red-50 border-red-200',       dot: 'bg-red-400',    line: 'bg-red-200',    gradient: 'bg-gradient-to-r from-red-300 to-orange-300' },
  { id: 'indigo', label: 'Indigo', color: 'text-indigo-700', bg: 'bg-indigo-50 border-indigo-200', dot: 'bg-indigo-400', line: 'bg-indigo-200', gradient: 'bg-gradient-to-r from-indigo-300 to-purple-300' },
  { id: 'orange', label: 'Orange', color: 'text-orange-700', bg: 'bg-orange-50 border-orange-200', dot: 'bg-orange-400', line: 'bg-orange-200', gradient: 'bg-gradient-to-r from-orange-300 to-yellow-300' },
  { id: 'cyan',   label: 'Cyan',   color: 'text-cyan-700',   bg: 'bg-cyan-50 border-cyan-200',     dot: 'bg-cyan-400',   line: 'bg-cyan-200',   gradient: 'bg-gradient-to-r from-cyan-300 to-blue-300' },
]
