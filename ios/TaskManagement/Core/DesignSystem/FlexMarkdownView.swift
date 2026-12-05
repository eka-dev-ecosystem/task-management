import SwiftUI

#if canImport(UIKit)
import UIKit
#endif

// MARK: - Windows-Path-Safe Escaped Newline Normalizer

public enum FlexTextNormalizer {
    /// Converts accidental double-escaped `\n` sequences from MCP payloads into real newlines
    /// while preserving fenced code blocks, inline code spans, and Windows file paths
    /// (e.g. `d:\horus\brightworld\ninja_delivery_billing_report_sample.xlsx`).
    public static func normalize(_ input: String) -> String {
        guard input.contains("\\n") else { return input }

        let chars = Array(input)
        let n = chars.count
        var out = ""
        out.reserveCapacity(n)

        var inFencedCode = false
        var inInlineCode = false
        var tokenStart = 0
        var lastChar: Character? = nil

        var i = 0
        while i < n {
            // Detect fenced code block toggle (```)
            if !inInlineCode, i + 2 < n, chars[i] == "`", chars[i + 1] == "`", chars[i + 2] == "`" {
                inFencedCode.toggle()
                out.append("```")
                lastChar = "`"
                i += 3
                tokenStart = i
                continue
            }

            // Detect inline code toggle (`)
            if !inFencedCode, chars[i] == "`" {
                inInlineCode.toggle()
                out.append("`")
                lastChar = "`"
                i += 1
                tokenStart = i
                continue
            }

            // Real newline resets inline code
            if chars[i] == "\n" {
                inInlineCode = false
                out.append("\n")
                lastChar = "\n"
                i += 1
                tokenStart = i
                continue
            }

            // Whitespace resets token start
            if chars[i] == " " || chars[i] == "\t" || chars[i] == "\r" {
                out.append(chars[i])
                lastChar = chars[i]
                i += 1
                tokenStart = i
                continue
            }

            // Literal `\n` outside code blocks / inline code
            if !inFencedCode, !inInlineCode, chars[i] == "\\", i + 1 < n, chars[i + 1] == "n" {
                let tokenPrefix = String(chars[tokenStart..<i])
                if !isWindowsPathPrefix(tokenPrefix), shouldConvertEscapedNewline(chars: chars, index: i, lastChar: lastChar) {
                    out.append("\n")
                    lastChar = "\n"
                    i += 2
                    tokenStart = i
                    continue
                }
            }

            out.append(chars[i])
            lastChar = chars[i]
            i += 1
        }

        return out
    }

    private static func isWindowsPathPrefix(_ prefix: String) -> Bool {
        guard !prefix.isEmpty else { return false }
        let wrappers: Set<Character> = ["(", "[", "\"", "'", "<"]
        let trimmed = String(prefix.drop(while: { wrappers.contains($0) }))
        let arr = Array(trimmed)
        if arr.count >= 2, arr[0].isLetter, arr[1] == ":" {
            return true
        }
        return trimmed.contains("\\")
    }

    private static func shouldConvertEscapedNewline(chars: [Character], index: Int, lastChar: Character?) -> Bool {
        let afterStart = index + 2
        if afterStart >= chars.count {
            return true
        }
        let afterStr = String(chars[afterStart...])
        if afterStr.hasPrefix("\\n") {
            return true
        }
        let trimmedAfter = afterStr.drop(while: { $0 == " " || $0 == "\t" })
        if trimmedAfter.hasPrefix("- ") ||
            trimmedAfter.hasPrefix("* ") ||
            trimmedAfter.hasPrefix("+ ") ||
            trimmedAfter.hasPrefix("#") ||
            trimmedAfter.hasPrefix("> ") ||
            trimmedAfter.hasPrefix("```") ||
            trimmedAfter.hasPrefix("\\n") ||
            startsWithOrderedListMarker(String(trimmedAfter)) {
            return true
        }

        guard index > 0, let prev = lastChar else { return true }
        let breakPrevChars: Set<Character> = [" ", "\t", "\n", "\r", ".", ":", ";", "!", "?", ")", "]", "`", "*", "_"]
        return breakPrevChars.contains(prev)
    }

    private static func startsWithOrderedListMarker(_ s: String) -> Bool {
        let chars = Array(s)
        var j = 0
        while j < chars.count && chars[j].isNumber {
            j += 1
        }
        guard j > 0, j + 1 < chars.count else { return false }
        return (chars[j] == "." || chars[j] == ")") && chars[j + 1] == " "
    }
}

// MARK: - Block Model & Lightweight Parser

enum FlexMarkdownBlock: Identifiable {
    case heading(id: Int, level: Int, text: String)
    case paragraph(id: Int, text: String)
    case bulletItem(id: Int, indent: Int, text: String)
    case numberedItem(id: Int, number: String, indent: Int, text: String)
    case checklistItem(id: Int, checked: Bool, text: String)
    case codeBlock(id: Int, language: String?, code: String)
    case blockquote(id: Int, text: String)
    case divider(id: Int)

    var id: Int {
        switch self {
        case .heading(let id, _, _),
             .paragraph(let id, _),
             .bulletItem(let id, _, _),
             .numberedItem(let id, _, _, _),
             .checklistItem(let id, _, _),
             .codeBlock(let id, _, _),
             .blockquote(let id, _),
             .divider(let id):
            return id
        }
    }
}

enum FlexMarkdownParser {
    static func parse(_ raw: String) -> [FlexMarkdownBlock] {
        let normalized = FlexTextNormalizer.normalize(raw)
        let lines = normalized.components(separatedBy: "\n")
        var blocks: [FlexMarkdownBlock] = []
        var nextId = 0

        var i = 0
        while i < lines.count {
            let line = lines[i]
            let trimmed = line.trimmingCharacters(in: .whitespaces)

            if trimmed.isEmpty {
                i += 1
                continue
            }

            // Fenced Code Block
            if trimmed.hasPrefix("```") {
                let lang = String(trimmed.dropFirst(3)).trimmingCharacters(in: .whitespaces)
                var codeLines: [String] = []
                i += 1
                while i < lines.count {
                    if lines[i].trimmingCharacters(in: .whitespaces).hasPrefix("```") {
                        i += 1
                        break
                    }
                    codeLines.append(lines[i])
                    i += 1
                }
                blocks.append(.codeBlock(id: nextId, language: lang.isEmpty ? nil : lang, code: codeLines.joined(separator: "\n")))
                nextId += 1
                continue
            }

            // Horizontal Divider
            if trimmed == "---" || trimmed == "***" || trimmed == "___" {
                blocks.append(.divider(id: nextId))
                nextId += 1
                i += 1
                continue
            }

            // Headings (#, ##, ###, ####)
            if let heading = parseHeading(trimmed) {
                blocks.append(.heading(id: nextId, level: heading.level, text: heading.text))
                nextId += 1
                i += 1
                continue
            }

            // Blockquote
            if trimmed.hasPrefix("> ") || trimmed == ">" {
                var quoteLines: [String] = []
                while i < lines.count {
                    let t = lines[i].trimmingCharacters(in: .whitespaces)
                    if t.hasPrefix("> ") {
                        quoteLines.append(String(t.dropFirst(2)))
                        i += 1
                    } else if t == ">" {
                        quoteLines.append("")
                        i += 1
                    } else {
                        break
                    }
                }
                blocks.append(.blockquote(id: nextId, text: quoteLines.joined(separator: "\n")))
                nextId += 1
                continue
            }

            // Task Checklist Item (- [ ] / - [x])
            if trimmed.hasPrefix("- [ ] ") || trimmed.hasPrefix("- [x] ") || trimmed.hasPrefix("- [X] ") {
                let checked = trimmed.hasPrefix("- [x] ") || trimmed.hasPrefix("- [X] ")
                let text = String(trimmed.dropFirst(6))
                blocks.append(.checklistItem(id: nextId, checked: checked, text: text))
                nextId += 1
                i += 1
                continue
            }

            // Bullet Item (- , * , + )
            let leadingSpaces = line.prefix(while: { $0 == " " || $0 == "\t" }).count
            let indentLevel = min(leadingSpaces / 2, 3)
            if trimmed.hasPrefix("- ") || trimmed.hasPrefix("* ") || trimmed.hasPrefix("+ ") {
                let text = String(trimmed.dropFirst(2))
                blocks.append(.bulletItem(id: nextId, indent: indentLevel, text: text))
                nextId += 1
                i += 1
                continue
            }

            // Ordered List Item (1. , 2) )
            if let numbered = parseNumbered(trimmed) {
                blocks.append(.numberedItem(id: nextId, number: numbered.number, indent: indentLevel, text: numbered.text))
                nextId += 1
                i += 1
                continue
            }

            // Paragraph (group consecutive plain lines)
            var paraLines: [String] = [trimmed]
            i += 1
            while i < lines.count {
                let nextTrimmed = lines[i].trimmingCharacters(in: .whitespaces)
                if nextTrimmed.isEmpty ||
                    nextTrimmed.hasPrefix("```") ||
                    nextTrimmed.hasPrefix("#") ||
                    nextTrimmed.hasPrefix("> ") ||
                    nextTrimmed.hasPrefix("- ") ||
                    nextTrimmed.hasPrefix("* ") ||
                    nextTrimmed.hasPrefix("+ ") ||
                    nextTrimmed == "---" ||
                    parseNumbered(nextTrimmed) != nil {
                    break
                }
                paraLines.append(nextTrimmed)
                i += 1
            }
            blocks.append(.paragraph(id: nextId, text: paraLines.joined(separator: "\n")))
            nextId += 1
        }

        return blocks
    }

    private static func parseHeading(_ line: String) -> (level: Int, text: String)? {
        var hashes = 0
        for ch in line {
            if ch == "#" { hashes += 1 } else { break }
        }
        guard hashes >= 1, hashes <= 4 else { return nil }
        let rest = line.dropFirst(hashes)
        guard rest.first == " " else { return nil }
        return (hashes, String(rest.dropFirst()).trimmingCharacters(in: .whitespaces))
    }

    private static func parseNumbered(_ line: String) -> (number: String, text: String)? {
        let chars = Array(line)
        var j = 0
        while j < chars.count && chars[j].isNumber {
            j += 1
        }
        guard j > 0, j + 1 < chars.count, (chars[j] == "." || chars[j] == ")"), chars[j + 1] == " " else {
            return nil
        }
        let num = String(chars[0..<j])
        let text = String(chars[(j + 2)...])
        return (num, text)
    }
}

// MARK: - Flex Markdown Reader View

public struct FlexMarkdownView: View {
    public let content: String
    public var compact: Bool = false
    public var maxBlocks: Int? = nil

    public init(content: String, compact: Bool = false, maxBlocks: Int? = nil) {
        self.content = content
        self.compact = compact
        self.maxBlocks = maxBlocks
    }

    private var blocks: [FlexMarkdownBlock] {
        let all = FlexMarkdownParser.parse(content)
        if let limit = maxBlocks, all.count > limit {
            return Array(all.prefix(limit))
        }
        return all
    }

    public var body: some View {
        VStack(alignment: .leading, spacing: compact ? 4 : 8) {
            ForEach(blocks) { block in
                blockView(for: block)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    @ViewBuilder
    private func blockView(for block: FlexMarkdownBlock) -> some View {
        switch block {
        case .heading(_, let level, let text):
            inlineText(text)
                .font(.system(size: headingSize(level), weight: .bold))
                .foregroundColor(.primary)
                .padding(.top, compact ? 2 : 4)

        case .paragraph(_, let text):
            inlineText(text)
                .font(.system(size: compact ? 12.5 : 13.5))
                .foregroundColor(compact ? .secondary : .primary.opacity(0.92))
                .lineLimit(compact ? 3 : nil)
                .fixedSize(horizontal: false, vertical: true)

        case .bulletItem(_, let indent, let text):
            HStack(alignment: .top, spacing: 6) {
                Text("•")
                    .font(.system(size: compact ? 12 : 13.5, weight: .bold))
                    .foregroundColor(AppColors.primary)
                inlineText(text)
                    .font(.system(size: compact ? 12.5 : 13.5))
                    .foregroundColor(compact ? .secondary : .primary.opacity(0.92))
                    .lineLimit(compact ? 2 : nil)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .padding(.leading, CGFloat(indent) * 14)

        case .numberedItem(_, let number, let indent, let text):
            HStack(alignment: .top, spacing: 6) {
                Text("\(number).")
                    .font(.system(size: compact ? 12 : 13, weight: .semibold, design: .monospaced))
                    .foregroundColor(AppColors.primary)
                    .frame(minWidth: 18, alignment: .trailing)
                inlineText(text)
                    .font(.system(size: compact ? 12.5 : 13.5))
                    .foregroundColor(compact ? .secondary : .primary.opacity(0.92))
                    .lineLimit(compact ? 2 : nil)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .padding(.leading, CGFloat(indent) * 14)

        case .checklistItem(_, let checked, let text):
            HStack(alignment: .top, spacing: 6) {
                Image(systemName: checked ? "checkmark.square.fill" : "square")
                    .font(.system(size: 13))
                    .foregroundColor(checked ? AppColors.statusDone : .secondary)
                    .padding(.top, 1)
                inlineText(text)
                    .font(.system(size: compact ? 12.5 : 13.5))
                    .strikethrough(checked)
                    .foregroundColor(checked ? .secondary : .primary)
                    .fixedSize(horizontal: false, vertical: true)
            }

        case .blockquote(_, let text):
            HStack(spacing: 8) {
                RoundedRectangle(cornerRadius: 2)
                    .fill(AppColors.primary.opacity(0.7))
                    .frame(width: 3)
                inlineText(text)
                    .font(.system(size: compact ? 12 : 13))
                    .italic()
                    .foregroundColor(.secondary)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .padding(.vertical, 4)
            .padding(.horizontal, 8)
            .background(AppColors.primary.opacity(0.06))
            .clipShape(RoundedRectangle(cornerRadius: 8))

        case .codeBlock(_, let language, let code):
            FlexCodeBlockView(language: language, code: code, compact: compact)

        case .divider:
            Divider()
                .padding(.vertical, 2)
        }
    }

    private func headingSize(_ level: Int) -> CGFloat {
        if compact { return 13 }
        switch level {
        case 1: return 17
        case 2: return 15.5
        case 3: return 14.5
        default: return 13.5
        }
    }

    private func inlineText(_ text: String) -> Text {
        if let attributed = try? AttributedString(
            markdown: text,
            options: AttributedString.MarkdownParsingOptions(
                interpretedSyntax: .inlineOnlyPreservingWhitespace
            )
        ) {
            return Text(attributed)
        }
        return Text(text)
    }
}

private struct FlexCodeBlockView: View {
    let language: String?
    let code: String
    let compact: Bool

    @State private var copied = false

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if !compact {
                HStack {
                    Text((language ?? "code").uppercased())
                        .font(.system(size: 10, weight: .semibold, design: .monospaced))
                        .foregroundColor(.secondary)
                    Spacer()
                    Button(action: copyCode) {
                        HStack(spacing: 4) {
                            Image(systemName: copied ? "checkmark" : "doc.on.doc")
                                .font(.system(size: 10, weight: .semibold))
                            Text(copied ? L10n.Markdown.copied : L10n.Markdown.copy)
                                .font(.system(size: 10, weight: .semibold))
                        }
                        .foregroundColor(copied ? AppColors.statusDone : AppColors.primary)
                        .padding(.horizontal, 8)
                        .padding(.vertical, 3)
                        .background(Color(.tertiarySystemGroupedBackground))
                        .clipShape(Capsule())
                    }
                    .buttonStyle(.plain)
                }
                .padding(.horizontal, 10)
                .padding(.vertical, 6)
                .background(Color.primary.opacity(0.05))
            }

            ScrollView(.horizontal, showsIndicators: false) {
                Text(code)
                    .font(.system(size: compact ? 11 : 12, design: .monospaced))
                    .foregroundColor(.primary)
                    .textSelection(.enabled)
                    .padding(10)
            }
        }
        .background(Color(.tertiarySystemGroupedBackground))
        .clipShape(RoundedRectangle(cornerRadius: 8))
        .overlay(
            RoundedRectangle(cornerRadius: 8)
                .stroke(Color.secondary.opacity(0.18), lineWidth: 1)
        )
    }

    private func copyCode() {
        #if canImport(UIKit)
        UIPasteboard.general.string = code
        UIImpactFeedbackGenerator(style: .light).impactOccurred()
        #endif
        copied = true
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.8) {
            copied = false
        }
    }
}

// MARK: - Flex Markdown Editor (Write / Preview + Quick Format Toolbar)

public struct FlexMarkdownEditor: View {
    @Binding public var text: String
    public var placeholder: String
    public var minHeight: CGFloat = 140

    @State private var selectedTab: Int = 0 // 0 = Write, 1 = Preview

    public init(text: Binding<String>, placeholder: String = "", minHeight: CGFloat = 140) {
        self._text = text
        self.placeholder = placeholder
        self.minHeight = minHeight
    }

    public var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            // Top bar: Write / Preview segmented control
            HStack {
                Picker("", selection: $selectedTab) {
                    Text(L10n.Markdown.write).tag(0)
                    Text(L10n.Markdown.preview).tag(1)
                }
                .pickerStyle(.segmented)
                .frame(maxWidth: 190)

                Spacer()

                Text(L10n.Markdown.formatHint)
                    .font(.system(size: 10))
                    .foregroundColor(.secondary)
                    .lineLimit(1)
            }

            if selectedTab == 0 {
                // Quick Format Toolbar
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 6) {
                        toolbarChip("B", bold: true) { appendToken("**bold**") }
                        toolbarChip("I", italic: true) { appendToken("*italic*") }
                        toolbarChip("H3") { appendLinePrefix("### ") }
                        toolbarChip("• List") { appendLinePrefix("- ") }
                        toolbarChip("1. Step") { appendLinePrefix("1. ") }
                        toolbarChip("`code`", mono: true) { appendToken("`code`") }
                        toolbarChip("```", mono: true) { appendLinePrefix("```\n\n```") }
                    }
                }

                ZStack(alignment: .topLeading) {
                    if text.isEmpty && !placeholder.isEmpty {
                        Text(placeholder)
                            .font(.system(size: 13))
                            .foregroundColor(Color.secondary.opacity(0.6))
                            .padding(.top, 8)
                            .padding(.leading, 5)
                            .allowsHitTesting(false)
                    }
                    TextEditor(text: $text)
                        .font(.system(size: 13, design: .monospaced))
                        .frame(minHeight: minHeight)
                        .scrollContentBackground(.hidden)
                }
                .padding(6)
                .background(Color(.tertiarySystemGroupedBackground))
                .clipShape(RoundedRectangle(cornerRadius: 8))
            } else {
                ScrollView {
                    if text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                        Text(L10n.Markdown.emptyPreview)
                            .font(.system(size: 13))
                            .italic()
                            .foregroundColor(.secondary)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    } else {
                        FlexMarkdownView(content: text)
                    }
                }
                .frame(minHeight: minHeight)
                .padding(10)
                .background(Color(.tertiarySystemGroupedBackground))
                .clipShape(RoundedRectangle(cornerRadius: 8))
            }
        }
    }

    private func toolbarChip(_ title: String, bold: Bool = false, italic: Bool = false, mono: Bool = false, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(title)
                .font(.system(size: 11, weight: bold ? .bold : .medium, design: mono ? .monospaced : .default))
                .italic(italic)
                .foregroundColor(.primary)
                .padding(.horizontal, 8)
                .padding(.vertical, 5)
                .background(Color(.tertiarySystemGroupedBackground))
                .clipShape(RoundedRectangle(cornerRadius: 6))
                .overlay(
                    RoundedRectangle(cornerRadius: 6)
                        .stroke(Color.secondary.opacity(0.18), lineWidth: 1)
                )
        }
        .buttonStyle(.plain)
    }

    private func appendToken(_ token: String) {
        if !text.isEmpty && !text.hasSuffix(" ") && !text.hasSuffix("\n") {
            text += " "
        }
        text += token
    }

    private func appendLinePrefix(_ prefix: String) {
        if !text.isEmpty && !text.hasSuffix("\n") {
            text += "\n"
        }
        text += prefix
    }
}
