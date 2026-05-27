export type ProcessingState = 'pending' | 'completed' | 'failed'
export type Category = string

export interface LookbackHistoryItem {
  id: string
  focus_type: 'category' | 'tags'
  focus_label: string
  focus_value: string | null
  period: string
  analysis: string
  entry_count: number
  created_at: string
}

export interface MediaItem {
  id: string
  entry_id: string
  media_type: 'image' | 'video'
  filename: string
  created_at: string
}

export interface Entry {
  id: string
  title: string
  raw_transcript: string
  audio_file_path: string | null
  audio_duration: number | null
  created_at: string
  updated_at: string
  is_processed: ProcessingState
  processing_error: string | null
  category: Category | null
  language: string | null
  advice: string | null
  notion_page_id: string | null
}

export interface Bullet {
  id: string
  entry_id: string
  content: string
  position: number
  is_edited: boolean
  created_at: string
  updated_at: string
}

export interface Tag {
  id: string
  name: string
}

export interface EntryWithMeta extends Entry {
  tags: Tag[]
}

export interface FullEntry extends EntryWithMeta {
  bullets: Bullet[]
  media: MediaItem[]
}

export interface ProcessingResult {
  title: string
  bullets: string[]
  keywords: string[]
  category: Category
  language: string
  advice: string
}
