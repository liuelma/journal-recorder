import type { Tag } from '@/lib/types'

export default function TagChip({ tag }: { tag: Tag }) {
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-brand-50 text-brand-700 border border-brand-100">
      #{tag.name}
    </span>
  )
}

export function TagList({ tags }: { tags: Tag[] }) {
  if (!tags.length) return null
  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.map(tag => <TagChip key={tag.id} tag={tag} />)}
    </div>
  )
}
