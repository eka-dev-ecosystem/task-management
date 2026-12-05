import React, { useMemo, useState } from 'react'
import type { Components } from 'react-markdown'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

import { useTranslation } from '@/i18n'
import { cn, normalizeFlexText } from '@/utils'

interface FlexMarkdownViewProps {
  content?: string | null
  emptyText?: string
  compact?: boolean
  maxLines?: number
  className?: string
}

const CodeBlockWithCopy: React.FC<{
  language?: string
  code: string
  compact?: boolean
}> = ({ language, code, compact }) => {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation()
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard API may be unavailable in insecure contexts
    }
  }

  return (
    <div className="my-2 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 dark:bg-slate-950 text-slate-100 shadow-xs">
      {!compact && (
        <div className="flex items-center justify-between px-3 py-1.5 bg-slate-800/90 dark:bg-slate-900/90 border-b border-slate-700/70 text-[10px]">
          <span className="font-mono uppercase tracking-wider text-slate-400">
            {language || 'code'}
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-700/70 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
          >
            <i className={`pi ${copied ? 'pi-check text-emerald-400' : 'pi-copy'} text-[9px]`} />
            <span>{copied ? t('common.copied') : t('common.copy')}</span>
          </button>
        </div>
      )}
      <pre className="p-3 overflow-x-auto text-[11px] sm:text-xs font-mono leading-relaxed text-slate-100">
        <code>{code}</code>
      </pre>
    </div>
  )
}

export const FlexMarkdownView: React.FC<FlexMarkdownViewProps> = ({
  content,
  emptyText,
  compact = false,
  maxLines,
  className
}) => {
  const normalized = useMemo(() => normalizeFlexText(content || '').trim(), [content])

  const components: Components = useMemo(
    () => ({
      h1: ({ children }) => (
        <h1
          className={cn(
            'font-bold text-slate-900 dark:text-slate-100 mt-3 first:mt-0 mb-1.5',
            compact ? 'text-xs' : 'text-base sm:text-lg'
          )}
        >
          {children}
        </h1>
      ),
      h2: ({ children }) => (
        <h2
          className={cn(
            'font-bold text-slate-900 dark:text-slate-100 mt-3 first:mt-0 mb-1.5',
            compact ? 'text-xs' : 'text-sm sm:text-base'
          )}
        >
          {children}
        </h2>
      ),
      h3: ({ children }) => (
        <h3
          className={cn(
            'font-semibold text-slate-800 dark:text-slate-100 mt-2.5 first:mt-0 mb-1',
            compact ? 'text-xs' : 'text-xs sm:text-sm'
          )}
        >
          {children}
        </h3>
      ),
      h4: ({ children }) => (
        <h4 className="font-semibold text-slate-800 dark:text-slate-200 text-xs mt-2 first:mt-0 mb-1">
          {children}
        </h4>
      ),
      p: ({ children }) => (
        <p
          className={cn(
            'text-slate-700 dark:text-slate-300 leading-relaxed break-words',
            compact ? 'text-xs mb-1 last:mb-0' : 'text-xs sm:text-sm mb-2 last:mb-0'
          )}
        >
          {children}
        </p>
      ),
      ul: ({ children }) => (
        <ul
          className={cn(
            'list-disc pl-4 sm:pl-5 space-y-1 text-slate-700 dark:text-slate-300',
            compact ? 'text-xs my-1' : 'text-xs sm:text-sm my-1.5'
          )}
        >
          {children}
        </ul>
      ),
      ol: ({ children }) => (
        <ol
          className={cn(
            'list-decimal pl-4 sm:pl-5 space-y-1 text-slate-700 dark:text-slate-300',
            compact ? 'text-xs my-1' : 'text-xs sm:text-sm my-1.5'
          )}
        >
          {children}
        </ol>
      ),
      li: ({ children }) => <li className="leading-relaxed break-words">{children}</li>,
      strong: ({ children }) => (
        <strong className="font-semibold text-slate-900 dark:text-slate-100">{children}</strong>
      ),
      em: ({ children }) => <em className="italic">{children}</em>,
      del: ({ children }) => (
        <del className="line-through text-slate-400 dark:text-slate-500">{children}</del>
      ),
      blockquote: ({ children }) => (
        <blockquote className="my-2 pl-3 border-l-2 border-indigo-400 dark:border-indigo-500 text-slate-600 dark:text-slate-400 italic bg-indigo-50/40 dark:bg-indigo-950/20 py-1 pr-2 rounded-r-lg">
          {children}
        </blockquote>
      ),
      hr: () => <hr className="my-3 border-slate-200 dark:border-slate-800" />,
      a: ({ href, children }) => (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="text-indigo-600 dark:text-indigo-400 underline decoration-indigo-400/50 hover:decoration-indigo-500 break-all"
        >
          {children}
        </a>
      ),
      table: ({ children }) => (
        <div className="my-2 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left text-xs border-collapse">{children}</table>
        </div>
      ),
      thead: ({ children }) => (
        <thead className="bg-slate-100/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200">
          {children}
        </thead>
      ),
      th: ({ children }) => (
        <th className="px-2.5 py-1.5 font-semibold border-b border-slate-200 dark:border-slate-700">
          {children}
        </th>
      ),
      td: ({ children }) => (
        <td className="px-2.5 py-1.5 border-b border-slate-100 dark:border-slate-800/80 text-slate-700 dark:text-slate-300">
          {children}
        </td>
      ),
      input: ({ type, checked }) => {
        if (type === 'checkbox') {
          return (
            <input
              type="checkbox"
              checked={Boolean(checked)}
              readOnly
              className="mr-1.5 rounded border-slate-300 dark:border-slate-700 text-indigo-600 align-middle pointer-events-none"
            />
          )
        }
        return null
      },
      pre: ({ children }) => <div className="not-prose">{children}</div>,
      code: ({ className: codeClassName, children }) => {
        const rawCode = String(children ?? '').replace(/\n$/, '')
        const match = /language-(\w+)/.exec(codeClassName || '')
        const isBlock = Boolean(match) || rawCode.includes('\n')

        if (isBlock) {
          return <CodeBlockWithCopy language={match?.[1]} code={rawCode} compact={compact} />
        }

        return (
          <code className="px-1.5 py-0.5 rounded-md bg-slate-200/75 dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 font-mono text-[11px] break-all">
            {children}
          </code>
        )
      }
    }),
    [compact]
  )

  if (!normalized) {
    if (!emptyText) return null
    return <p className="text-xs italic text-slate-400 dark:text-slate-500">{emptyText}</p>
  }

  return (
    <div
      className={cn(
        'flex-markdown min-w-0',
        maxLines === 3 && 'line-clamp-3',
        maxLines === 4 && 'line-clamp-4',
        maxLines === 5 && 'line-clamp-5',
        className
      )}
    >
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {normalized}
      </ReactMarkdown>
    </div>
  )
}
