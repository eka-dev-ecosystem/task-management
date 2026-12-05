package mcp

import (
	"strings"
	"unicode"
)

// normalizeFlexText converts accidental double-escaped newline sequences (`\n`)
// sent by MCP clients into real newlines while preserving fenced code blocks,
// inline code spans, and Windows-style file paths (e.g. `d:\horus\ninja_file.xlsx`).
func normalizeFlexText(input string) string {
	if !strings.Contains(input, `\n`) {
		return input
	}

	var b strings.Builder
	b.Grow(len(input))

	n := len(input)
	inFencedCode := false
	inInlineCode := false
	tokenStart := 0
	lastByte := byte(0)

	for i := 0; i < n; {
		// Detect fenced code block toggle (```)
		if !inInlineCode && i+2 < n && input[i] == '`' && input[i+1] == '`' && input[i+2] == '`' {
			inFencedCode = !inFencedCode
			b.WriteString("```")
			lastByte = '`'
			i += 3
			tokenStart = i
			continue
		}

		// Detect inline code toggle (`) outside fenced blocks
		if !inFencedCode && input[i] == '`' {
			inInlineCode = !inInlineCode
			b.WriteByte('`')
			lastByte = '`'
			i++
			tokenStart = i
			continue
		}

		// Reset inline code if an actual newline is encountered
		if input[i] == '\n' {
			inInlineCode = false
			b.WriteByte('\n')
			lastByte = '\n'
			i++
			tokenStart = i
			continue
		}

		// Track non-whitespace token boundaries
		if input[i] == ' ' || input[i] == '\t' || input[i] == '\r' {
			b.WriteByte(input[i])
			lastByte = input[i]
			i++
			tokenStart = i
			continue
		}

		// Handle literal `\n` outside code blocks / inline code
		if !inFencedCode && !inInlineCode && input[i] == '\\' && i+1 < n && input[i+1] == 'n' {
			tokenPrefix := input[tokenStart:i]
			if !isWindowsPathPrefix(tokenPrefix) && shouldConvertEscapedNewline(input, i, lastByte) {
				b.WriteByte('\n')
				lastByte = '\n'
				i += 2
				tokenStart = i
				continue
			}
		}

		b.WriteByte(input[i])
		lastByte = input[i]
		i++
	}

	return b.String()
}

// isWindowsPathPrefix checks whether the current non-whitespace token prefix
// looks like a Windows drive path (e.g. `C:\foo`, `d:\horus\brightworld`),
// UNC path (`\\server\share`), or backslash-delimited relative path (`dir\sub`).
func isWindowsPathPrefix(prefix string) bool {
	if prefix == "" {
		return false
	}
	// Strip common leading wrappers like `(`, `[`, `"`, `'`, `<`
	trimmed := strings.TrimLeft(prefix, "([\"'<")
	// Windows drive letter like `d:\` or `C:` immediately before `\n`
	if len(trimmed) >= 2 && unicode.IsLetter(rune(trimmed[0])) && trimmed[1] == ':' {
		return true
	}
	// UNC path or already contains a backslash in the same token
	if strings.Contains(trimmed, `\`) {
		return true
	}
	return false
}

// shouldConvertEscapedNewline decides whether literal `\n` at index i
// represents an intended line break rather than a literal escape/path.
func shouldConvertEscapedNewline(input string, i int, lastByte byte) bool {
	// Look ahead past `\n`
	after := input[i+2:]
	if after == "" {
		return true
	}

	// Double escaped newline `\n\n`
	if strings.HasPrefix(after, `\n`) {
		return true
	}

	// Followed by whitespace or common Markdown structural markers
	trimmedAfter := strings.TrimLeft(after, " \t")
	if strings.HasPrefix(trimmedAfter, "- ") ||
		strings.HasPrefix(trimmedAfter, "* ") ||
		strings.HasPrefix(trimmedAfter, "+ ") ||
		strings.HasPrefix(trimmedAfter, "#") ||
		strings.HasPrefix(trimmedAfter, "> ") ||
		strings.HasPrefix(trimmedAfter, "```") ||
		strings.HasPrefix(trimmedAfter, `\n`) ||
		startsWithOrderedListMarker(trimmedAfter) {
		return true
	}

	// Look behind before `\n` using the last emitted byte
	if i == 0 || lastByte == 0 {
		return true
	}
	switch lastByte {
	case ' ', '\t', '\n', '\r', '.', ':', ';', '!', '?', ')', ']', '`', '*', '_':
		return true
	}

	return false
}

func startsWithOrderedListMarker(s string) bool {
	j := 0
	for j < len(s) && s[j] >= '0' && s[j] <= '9' {
		j++
	}
	if j == 0 || j+1 >= len(s) {
		return false
	}
	return (s[j] == '.' || s[j] == ')') && s[j+1] == ' '
}
