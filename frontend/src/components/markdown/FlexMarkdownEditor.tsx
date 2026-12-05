import React, { useEffect, useRef, useState } from 'react'

import { useTranslation } from '@/i18n'
import { cn } from '@/utils'

import { FlexMarkdownView } from './FlexMarkdownView'

interface FlexMarkdownEditorProps {
  value: string
  onChange: (value: string) => void
  label?: string
  placeholder?: string
  emptyText?: string
  defaultMode?: 'preview' | 'edit'
  resetKey?: string | number
  minRows?: number
  className?: string
  previewMaxHeightClass?: string
}

type FormatAction =
  | 'bold'
  | 'italic'
  | 'heading'
  | 'bullet'
  | 'numbered'
  | 'inlineCode'
  | 'codeBlock'
  | 'link'

export const FlexMarkdownEditor: React.FC<FlexMarkdownEditorProps> = ({
  value,
  onChange,
  label,
  placeholder,
  emptyText,
  defaultMode = 'preview',
  resetKey,
  minRows = 5,
  className,
  previewMaxHeightClass
}) => {
  const { t } = useTranslation()
  const [mode, setMode] = useState<'preview' | 'edit'>(() =>
    value.trim() ? defaultMode : 'edit'
  )
  const [editTab, setEditTab] = useState<'write' | 'preview'>('write')
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)

  useEffect(() => {
    setMode(value.trim() ? defaultMode : 'edit')
    setEditTab('write')
    // Only reset mode when entity (resetKey) changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey])

  const applyFormat = (action: FormatAction) => {
    const el = textareaRef.current
    if (!el) return

    const start = el.selectionStart
    const end = el.selectionEnd
    const selected = value.slice(start, end)
    let replacement = ''
    let cursorStart = start
    let cursorEnd = end

    switch (action) {
      case 'bold': {
        const inner = selected || 'bold text'
        replacement = `**${inner}**`
        cursorStart = start + 2
        cursorEnd = cursorStart + inner.length
        break
      }
      case 'italic': {
        const inner = selected || 'italic text'
        replacement = `*${inner}*`
        cursorStart = start + 1
        cursorEnd = cursorStart + inner.length
        break
      }
      case 'heading': {
        const prefix = start > 0 && value[start - 1] !== '\n' ? '\n### ' : '### '
        const inner = selected || 'Section Title'
        replacement = `${prefix}${inner}`
        cursorStart = start + prefix.length
        cursorEnd = cursorStart + inner.length
        break
      }
      case 'bullet': {
        const prefix = start > 0 && value[start - 1] !== '\n' ? '\n- ' : '- '
        const inner = selected || 'List item'
        replacement = `${prefix}${inner}`
        cursorStart = start + prefix.length
        cursorEnd = cursorStart + inner.length
        break
      }
      case 'numbered': {
        const prefix = start > 0 && value[start - 1] !== '\n' ? '\n1. ' : '1. '
        const inner = selected || 'First step'
        replacement = `${prefix}${inner}`
        cursorStart = start + prefix.length
        cursorEnd = cursorStart + inner.length
        break
      }
      case 'inlineCode': {
        const inner = selected || 'code'
        replacement = `\`${inner}\``
        cursorStart = start + 1
        cursorEnd = cursorStart + inner.length
        break
      }
      case 'codeBlock': {
        const prefix = start > 0 && value[start - 1] !== '\n' ? '\n```\n' : '```\n'
        const inner = selected || 'command or snippet'
        replacement = `${prefix}${inner}\n\`\`\``
        cursorStart = start + prefix.length
        cursorEnd = cursorStart + inner.length
        break
      }
      case 'link': {
        const inner = selected || 'link text'
        replacement = `[${inner}](https://)`
        cursorStart = start + inner.length + 3
        cursorEnd = cursorStart + 8
        break
      }
    }

    const next = value.slice(0, start) + replacement + value.slice(end)
    onChange(next)
    setEditTab('write')

    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus()
        textareaRef.current.setSelectionRange(cursorStart, cursorEnd)
      }
    })
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.metaKey || e.ctrlKey) {
      const key = e.key.toLowerCase()
      if (key === 'b') {
        e.preventDefault()
        applyFormat('bold')
      } else if (key === 'i') {
        e.preventDefault()
        applyFormat('italic')
      } else if (key === 'e') {
        e.preventDefault()
        applyFormat('inlineCode')
      }
    }
  }

  const toolbarButtons: Array<{
    action: FormatAction
    label: string
    icon?: string
    tooltip: string
  }> = [
    { action: 'bold', label: 'B', tooltip: t('common.markdown.bold') },
    { action: 'italic', label: 'I', tooltip: t('common.markdown.italic') },
    { action: 'heading', label: 'H3', tooltip: t('common.markdown.heading') },
    { action: 'bullet', label: '', icon: 'pi-list', tooltip: t('common.markdown.bulletList') },
    { action: 'numbered', label: '1.', tooltip: t('common.markdown.numberedList') },
    { action: 'inlineCode', label: '<>', tooltip: t('common.markdown.inlineCode') },
    { action: 'codeBlock', label: '', icon: 'pi-code', tooltip: t('common.markdown.codeBlock') },
    { action: 'link', label: '', icon: 'pi-link', tooltip: t('common.markdown.link') }
  ]

  return (
    <div className={cn('space-y-1.5', className)}>
      {/* Optional Header Row */}
      <div className="flex items-center justify-between gap-2">
        {label ? (
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {label}
          </label>
        ) : (
          <span />
        )}

        {mode === 'preview' ? (
          <button
            type="button"
            onClick={() => {
              setMode('edit')
              setEditTab('write')
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 transition-colors cursor-pointer"
          >
            <i className="pi pi-pencil text-[10px]" />
            <span>{t('common.markdown.edit')}</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline text-[10px] text-slate-400 dark:text-slate-500">
              {t('common.markdown.formatHint')}
            </span>
            {value.trim() && (
              <button
                type="button"
                onClick={() => setMode('preview')}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <i className="pi pi-eye text-[10px]" />
                <span>{t('common.markdown.doneEditing')}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Preview Mode Surface */}
      {mode === 'preview' ? (
        <div
          onDoubleClick={() => {
            setMode('edit')
            setEditTab('write')
          }}
          className={cn(
            'rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3.5 transition-colors hover:border-slate-300 dark:hover:border-slate-700',
            previewMaxHeightClass && `${previewMaxHeightClass} overflow-y-auto`
          )}
        >
          {value.trim() ? (
            <FlexMarkdownView content={value} />
          ) : (
            <button
              type="button"
              onClick={() => {
                setMode('edit')
                setEditTab('write')
              }}
              className="w-full text-left text-xs text-slate-400 dark:text-slate-500 italic cursor-pointer"
            >
              {emptyText || t('common.markdown.clickToAdd')}
            </button>
          )}
        </div>
      ) : (
        /* Edit Mode with Write/Preview Tabs & Quick Toolbar */
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 overflow-hidden focus-within:border-indigo-500 transition-colors">
          {/* Toolbar Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/80">
            {/* Write / Preview Switcher */}
            <div className="inline-flex items-center rounded-lg bg-slate-200/70 dark:bg-slate-800 p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setEditTab('write')}
                className={cn(
                  'px-2 py-0.5 rounded-md transition-colors cursor-pointer',
                  editTab === 'write'
                    ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                )}
              >
                {t('common.markdown.write')}
              </button>
              <button
                type="button"
                onClick={() => setEditTab('preview')}
                className={cn(
                  'px-2 py-0.5 rounded-md transition-colors cursor-pointer',
                  editTab === 'preview'
                    ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                )}
              >
                {t('common.markdown.preview')}
              </button>
            </div>

            {/* Quick Format Toolbar (visible in Write tab) */}
            {editTab === 'write' && (
              <div className="flex items-center gap-0.5 flex-wrap">
                {toolbarButtons.map((btn) => (
                  <button
                    key={btn.action}
                    type="button"
                    onClick={() => applyFormat(btn.action)}
                    title={btn.tooltip}
                    className={cn(
                      'px-1.5 py-1 rounded-md text-[11px] text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer',
                      btn.action === 'bold' && 'font-bold',
                      btn.action === 'italic' && 'italic font-serif',
                      btn.action === 'inlineCode' && 'font-mono text-[10px]'
                    )}
                  >
                    {btn.icon ? <i className={`pi ${btn.icon} text-[11px]`} /> : btn.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Body: Textarea or Live Preview */}
          {editTab === 'write' ? (
            <textarea
              ref={textareaRef}
              rows={minRows}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              className="w-full text-xs sm:text-sm text-slate-800 dark:text-slate-200 bg-transparent p-3 focus:outline-none resize-y min-h-[110px] font-mono leading-relaxed placeholder-slate-400 dark:placeholder-slate-600"
            />
          ) : (
            <div className="p-3.5 min-h-[110px] max-h-[360px] overflow-y-auto">
              <FlexMarkdownView content={value} emptyText={t('common.markdown.emptyPreview')} />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
