'use client'

import { PACK_LABELS, type PackId } from '@/lib/wordpacks'

const PACK_IDS = Object.keys(PACK_LABELS) as PackId[]

/** Classic / Kenya word pack picker, used in Practice. */
export default function PackToggle({ pack, onChange }: { pack: PackId; onChange: (pack: PackId) => void }) {
  const onClick = (e: React.MouseEvent<HTMLButtonElement>) => onChange(e.currentTarget.dataset.pack as PackId)
  return (
    <div role="group" aria-label="Word pack" className="flex gap-1 rounded-full border-2 border-gray-900/10 dark:border-white/10 bg-white/60 dark:bg-gray-900/60 p-1">
      {PACK_IDS.map((id) => (
        <button
          key={id}
          data-pack={id}
          onClick={onClick}
          aria-pressed={pack === id}
          className={`px-3 py-1.5 rounded text-sm transition active:scale-95 ${
            pack === id
              ? 'bg-gray-900 text-white dark:bg-white dark:text-black font-semibold'
              : 'text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800'
          }`}
        >
          {PACK_LABELS[id]}
        </button>
      ))}
    </div>
  )
}
