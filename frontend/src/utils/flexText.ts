/**
 * Normalizes accidental double-escaped newline sequences (`\n`) from MCP payloads
 * into real newlines while preserving fenced code blocks, inline code spans,
 * and Windows-style file paths (e.g. `d:\horus\brightworld\ninja_file.xlsx`).
 */
export function normalizeFlexText(input: string): string {
  if (!input || !input.includes('\\n')) {
    return input || ''
  }

  let out = ''
  const n = input.length
  let inFencedCode = false
  let inInlineCode = false
  let tokenStart = 0
  let lastChar = ''

  for (let i = 0; i < n; ) {
    // Detect fenced code block toggle (```)
    if (!inInlineCode && input.startsWith('```', i)) {
      inFencedCode = !inFencedCode
      out += '```'
      lastChar = '`'
      i += 3
      tokenStart = i
      continue
    }

    // Detect inline code toggle (`) outside fenced blocks
    if (!inFencedCode && input[i] === '`') {
      inInlineCode = !inInlineCode
      out += '`'
      lastChar = '`'
      i += 1
      tokenStart = i
      continue
    }

    // Reset inline code on real newline
    if (input[i] === '\n') {
      inInlineCode = false
      out += '\n'
      lastChar = '\n'
      i += 1
      tokenStart = i
      continue
    }

    // Track whitespace boundaries
    if (input[i] === ' ' || input[i] === '\t' || input[i] === '\r') {
      out += input[i]
      lastChar = input[i]
      i += 1
      tokenStart = i
      continue
    }

    // Handle literal `\n` outside code blocks/inline code
    if (!inFencedCode && !inInlineCode && input[i] === '\\' && i + 1 < n && input[i + 1] === 'n') {
      const tokenPrefix = input.slice(tokenStart, i)
      if (!isWindowsPathPrefix(tokenPrefix) && shouldConvertEscapedNewline(input, i, lastChar)) {
        out += '\n'
        lastChar = '\n'
        i += 2
        tokenStart = i
        continue
      }
    }

    out += input[i]
    lastChar = input[i]
    i += 1
  }

  return out
}

function isWindowsPathPrefix(prefix: string): boolean {
  if (!prefix) return false
  const trimmed = prefix.replace(/^([(["'<])+/, '')
  if (/^[A-Za-z]:/.test(trimmed)) {
    return true
  }
  return trimmed.includes('\\')
}

function shouldConvertEscapedNewline(input: string, i: number, lastChar: string): boolean {
  const after = input.slice(i + 2)
  if (!after) return true
  if (after.startsWith('\\n')) return true

  const trimmedAfter = after.replace(/^[ \t]+/, '')
  if (
    trimmedAfter.startsWith('- ') ||
    trimmedAfter.startsWith('* ') ||
    trimmedAfter.startsWith('+ ') ||
    trimmedAfter.startsWith('#') ||
    trimmedAfter.startsWith('> ') ||
    trimmedAfter.startsWith('```') ||
    trimmedAfter.startsWith('\\n') ||
    /^\d+[.)]\s/.test(trimmedAfter)
  ) {
    return true
  }

  if (i === 0 || !lastChar) return true
  return ' \t\n\r.:;!?)]`*_' .includes(lastChar)
}
