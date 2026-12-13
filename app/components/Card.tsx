// components/Card.tsx
import React from 'react'

type CardProps = {
  title: string
  description: string
  tag?: string
  footer?: React.ReactNode
}

export function Card({ title, description, tag, footer }: CardProps) {
  return (
    <div className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-900/80 p-6 shadow-lg transition hover:border-zinc-700 hover:bg-zinc-900">
      <div>
        {tag && (
          <span className="mb-3 inline-block rounded-full border border-zinc-700/80 bg-zinc-800 px-3 py-1 text-xs font-medium text-zinc-300">
            {tag}
          </span>
        )}
        <h3 className="text-lg font-semibold tracking-tight text-zinc-100">
          {title}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          {description}
        </p>
      </div>

      {footer && (
        <div className="mt-6 border-t border-zinc-800/80 pt-4">
          {footer}
        </div>
      )}
    </div>
  )
}