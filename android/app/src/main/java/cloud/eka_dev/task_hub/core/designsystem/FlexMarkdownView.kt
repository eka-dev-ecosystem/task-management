package cloud.eka_dev.task_hub.core.designsystem

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.CheckBox
import androidx.compose.material.icons.filled.CheckBoxOutlineBlank
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.eka_dev.task_hub.R
import kotlinx.coroutines.delay

/**
 * Normalizes accidental double-escaped `\n` sequences from MCP payloads into real newlines
 * while preserving fenced code blocks, inline code spans, and Windows-style paths
 * (e.g. `d:\horus\brightworld\ninja_delivery_billing_report_sample.xlsx`).
 */
fun normalizeFlexText(input: String): String {
    if (!input.contains("\\n")) return input

    val sb = StringBuilder(input.length)
    val n = input.length
    var inFencedCode = false
    var inInlineCode = false
    var tokenStart = 0
    var lastChar: Char? = null

    var i = 0
    while (i < n) {
        if (!inInlineCode && i + 2 < n && input[i] == '`' && input[i + 1] == '`' && input[i + 2] == '`') {
            inFencedCode = !inFencedCode
            sb.append("```")
            lastChar = '`'
            i += 3
            tokenStart = i
            continue
        }
        if (!inFencedCode && input[i] == '`') {
            inInlineCode = !inInlineCode
            sb.append('`')
            lastChar = '`'
            i++
            tokenStart = i
            continue
        }
        if (input[i] == '\n') {
            inInlineCode = false
            sb.append('\n')
            lastChar = '\n'
            i++
            tokenStart = i
            continue
        }
        if (input[i] == ' ' || input[i] == '\t' || input[i] == '\r') {
            sb.append(input[i])
            lastChar = input[i]
            i++
            tokenStart = i
            continue
        }
        if (!inFencedCode && !inInlineCode && input[i] == '\\' && i + 1 < n && input[i + 1] == 'n') {
            val tokenPrefix = input.substring(tokenStart, i)
            if (!isWindowsPathPrefix(tokenPrefix) && shouldConvertEscapedNewline(input, i, lastChar)) {
                sb.append('\n')
                lastChar = '\n'
                i += 2
                tokenStart = i
                continue
            }
        }
        sb.append(input[i])
        lastChar = input[i]
        i++
    }
    return sb.toString()
}

private fun isWindowsPathPrefix(prefix: String): Boolean {
    if (prefix.isEmpty()) return false
    val trimmed = prefix.trimStart('(', '[', '"', '\'', '<')
    if (trimmed.length >= 2 && trimmed[0].isLetter() && trimmed[1] == ':') {
        return true
    }
    return trimmed.contains('\\')
}

private fun shouldConvertEscapedNewline(input: String, index: Int, lastChar: Char?): Boolean {
    val after = input.substring(index + 2)
    if (after.isEmpty()) return true
    if (after.startsWith("\\n")) return true

    val trimmedAfter = after.trimStart(' ', '\t')
    if (trimmedAfter.startsWith("- ") ||
        trimmedAfter.startsWith("* ") ||
        trimmedAfter.startsWith("+ ") ||
        trimmedAfter.startsWith("#") ||
        trimmedAfter.startsWith("> ") ||
        trimmedAfter.startsWith("```") ||
        trimmedAfter.startsWith("\\n") ||
        startsWithOrderedListMarker(trimmedAfter)
    ) {
        return true
    }

    if (index == 0 || lastChar == null) return true
    return lastChar in " \t\n\r.:;!?)]`*_"
}

private fun startsWithOrderedListMarker(s: String): Boolean {
    var j = 0
    while (j < s.length && s[j].isDigit()) j++
    if (j == 0 || j + 1 >= s.length) return false
    return (s[j] == '.' || s[j] == ')') && s[j + 1] == ' '
}

private sealed class FlexBlock {
    data class Heading(val level: Int, val text: String) : FlexBlock()
    data class Paragraph(val text: String) : FlexBlock()
    data class BulletItem(val indent: Int, val text: String) : FlexBlock()
    data class NumberedItem(val number: String, val indent: Int, val text: String) : FlexBlock()
    data class ChecklistItem(val checked: Boolean, val text: String) : FlexBlock()
    data class CodeBlock(val language: String?, val code: String) : FlexBlock()
    data class Blockquote(val text: String) : FlexBlock()
    data object Divider : FlexBlock()
}

private fun parseFlexBlocks(raw: String): List<FlexBlock> {
    val normalized = normalizeFlexText(raw)
    val lines = normalized.split("\n")
    val blocks = mutableListOf<FlexBlock>()

    var i = 0
    while (i < lines.size) {
        val line = lines[i]
        val trimmed = line.trim()
        if (trimmed.isEmpty()) {
            i++
            continue
        }

        // Fenced Code Block
        if (trimmed.startsWith("```")) {
            val lang = trimmed.removePrefix("```").trim().ifEmpty { null }
            val codeLines = mutableListOf<String>()
            i++
            while (i < lines.size) {
                if (lines[i].trim().startsWith("```")) {
                    i++
                    break
                }
                codeLines.add(lines[i])
                i++
            }
            blocks.add(FlexBlock.CodeBlock(lang, codeLines.joinToString("\n")))
            continue
        }

        // Divider
        if (trimmed == "---" || trimmed == "***" || trimmed == "___") {
            blocks.add(FlexBlock.Divider)
            i++
            continue
        }

        // Heading
        val heading = parseHeadingLine(trimmed)
        if (heading != null) {
            blocks.add(FlexBlock.Heading(heading.first, heading.second))
            i++
            continue
        }

        // Blockquote
        if (trimmed.startsWith("> ") || trimmed == ">") {
            val quoteLines = mutableListOf<String>()
            while (i < lines.size) {
                val t = lines[i].trim()
                if (t.startsWith("> ")) {
                    quoteLines.add(t.removePrefix("> "))
                    i++
                } else if (t == ">") {
                    quoteLines.add("")
                    i++
                } else {
                    break
                }
            }
            blocks.add(FlexBlock.Blockquote(quoteLines.joinToString("\n")))
            continue
        }

        // Checklist item
        if (trimmed.startsWith("- [ ] ") || trimmed.startsWith("- [x] ") || trimmed.startsWith("- [X] ")) {
            val checked = trimmed.startsWith("- [x] ") || trimmed.startsWith("- [X] ")
            blocks.add(FlexBlock.ChecklistItem(checked, trimmed.substring(6)))
            i++
            continue
        }

        // Bullet item
        val leadingSpaces = line.takeWhile { it == ' ' || it == '\t' }.length
        val indent = (leadingSpaces / 2).coerceAtMost(3)
        if (trimmed.startsWith("- ") || trimmed.startsWith("* ") || trimmed.startsWith("+ ")) {
            blocks.add(FlexBlock.BulletItem(indent, trimmed.substring(2)))
            i++
            continue
        }

        // Ordered list item
        val numbered = parseNumberedLine(trimmed)
        if (numbered != null) {
            blocks.add(FlexBlock.NumberedItem(numbered.first, indent, numbered.second))
            i++
            continue
        }

        // Paragraph
        val paraLines = mutableListOf(trimmed)
        i++
        while (i < lines.size) {
            val next = lines[i].trim()
            if (next.isEmpty() ||
                next.startsWith("```") ||
                parseHeadingLine(next) != null ||
                next.startsWith("> ") ||
                next.startsWith("- ") ||
                next.startsWith("* ") ||
                next.startsWith("+ ") ||
                next == "---" ||
                parseNumberedLine(next) != null
            ) {
                break
            }
            paraLines.add(next)
            i++
        }
        blocks.add(FlexBlock.Paragraph(paraLines.joinToString("\n")))
    }

    return blocks
}

private fun parseHeadingLine(line: String): Pair<Int, String>? {
    var hashes = 0
    while (hashes < line.length && line[hashes] == '#') hashes++
    if (hashes !in 1..4 || hashes >= line.length || line[hashes] != ' ') return null
    return hashes to line.substring(hashes + 1).trim()
}

private fun parseNumberedLine(line: String): Pair<String, String>? {
    var j = 0
    while (j < line.length && line[j].isDigit()) j++
    if (j == 0 || j + 1 >= line.length) return null
    if ((line[j] == '.' || line[j] == ')') && line[j + 1] == ' ') {
        return line.substring(0, j) to line.substring(j + 2)
    }
    return null
}

private fun parseInlineMarkdown(
    text: String,
    codeBg: Color,
    codeFg: Color,
    linkColor: Color
): AnnotatedString = buildAnnotatedString {
    val n = text.length
    var i = 0
    while (i < n) {
        // Inline code `...`
        if (text[i] == '`') {
            val end = text.indexOf('`', i + 1)
            if (end > i + 1) {
                val startIdx = length
                append(text.substring(i + 1, end))
                addStyle(
                    SpanStyle(
                        fontFamily = FontFamily.Monospace,
                        background = codeBg,
                        color = codeFg,
                        fontSize = 12.sp
                    ),
                    startIdx,
                    length
                )
                i = end + 1
                continue
            }
        }

        // Bold **...**
        if (i + 1 < n && text[i] == '*' && text[i + 1] == '*') {
            val end = text.indexOf("**", i + 2)
            if (end > i + 2) {
                val startIdx = length
                append(parseInlineMarkdown(text.substring(i + 2, end), codeBg, codeFg, linkColor))
                addStyle(SpanStyle(fontWeight = FontWeight.Bold), startIdx, length)
                i = end + 2
                continue
            }
        }

        // Strikethrough ~~...~~
        if (i + 1 < n && text[i] == '~' && text[i + 1] == '~') {
            val end = text.indexOf("~~", i + 2)
            if (end > i + 2) {
                val startIdx = length
                append(text.substring(i + 2, end))
                addStyle(SpanStyle(textDecoration = TextDecoration.LineThrough), startIdx, length)
                i = end + 2
                continue
            }
        }

        // Markdown link [label](url)
        if (text[i] == '[') {
            val closeBracket = text.indexOf(']', i + 1)
            if (closeBracket > i + 1 && closeBracket + 1 < n && text[closeBracket + 1] == '(') {
                val closeParen = text.indexOf(')', closeBracket + 2)
                if (closeParen > closeBracket + 2) {
                    val label = text.substring(i + 1, closeBracket)
                    val url = text.substring(closeBracket + 2, closeParen)
                    val startIdx = length
                    append(label)
                    addLink(
                        LinkAnnotation.Url(
                            url = url,
                            styles = TextLinkStyles(
                                style = SpanStyle(
                                    color = linkColor,
                                    textDecoration = TextDecoration.Underline
                                )
                            )
                        ),
                        startIdx,
                        length
                    )
                    i = closeParen + 1
                    continue
                }
            }
        }

        // Italic *...* (single asterisk)
        if (text[i] == '*' && (i + 1 >= n || text[i + 1] != '*')) {
            val end = text.indexOf('*', i + 1)
            if (end > i + 1 && !text.substring(i + 1, end).startsWith(" ")) {
                val startIdx = length
                append(text.substring(i + 1, end))
                addStyle(SpanStyle(fontStyle = FontStyle.Italic), startIdx, length)
                i = end + 1
                continue
            }
        }

        append(text[i])
        i++
    }
}

@Composable
fun FlexMarkdownView(
    content: String,
    modifier: Modifier = Modifier,
    compact: Boolean = false,
    maxBlocks: Int? = null
) {
    val allBlocks = remember(content) { parseFlexBlocks(content) }
    val blocks = if (maxBlocks != null && allBlocks.size > maxBlocks) {
        allBlocks.take(maxBlocks)
    } else {
        allBlocks
    }

    val codeBg = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.85f)
    val codeFg = BrandPrimary
    val linkColor = BrandPrimary
    val bodyColor = if (compact) {
        MaterialTheme.colorScheme.onSurfaceVariant
    } else {
        MaterialTheme.colorScheme.onSurface.copy(alpha = 0.92f)
    }
    val bodyFontSize = if (compact) 12.sp else 13.5.sp

    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(if (compact) 4.dp else 7.dp)
    ) {
        blocks.forEach { block ->
            when (block) {
                is FlexBlock.Heading -> {
                    val fontSize = when {
                        compact -> 13.sp
                        block.level == 1 -> 17.sp
                        block.level == 2 -> 15.5.sp
                        block.level == 3 -> 14.5.sp
                        else -> 13.5.sp
                    }
                    Text(
                        text = parseInlineMarkdown(block.text, codeBg, codeFg, linkColor),
                        fontSize = fontSize,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onSurface,
                        modifier = Modifier.padding(top = if (compact) 2.dp else 4.dp)
                    )
                }

                is FlexBlock.Paragraph -> {
                    Text(
                        text = parseInlineMarkdown(block.text, codeBg, codeFg, linkColor),
                        fontSize = bodyFontSize,
                        lineHeight = if (compact) 17.sp else 20.sp,
                        color = bodyColor,
                        maxLines = if (compact) 3 else Int.MAX_VALUE,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                is FlexBlock.BulletItem -> {
                    Row(
                        modifier = Modifier.padding(start = (block.indent * 12).dp),
                        verticalAlignment = Alignment.Top
                    ) {
                        Text(
                            text = "•",
                            fontSize = bodyFontSize,
                            fontWeight = FontWeight.Bold,
                            color = BrandPrimary,
                            modifier = Modifier.padding(end = 6.dp)
                        )
                        Text(
                            text = parseInlineMarkdown(block.text, codeBg, codeFg, linkColor),
                            fontSize = bodyFontSize,
                            lineHeight = if (compact) 17.sp else 20.sp,
                            color = bodyColor,
                            maxLines = if (compact) 2 else Int.MAX_VALUE,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f)
                        )
                    }
                }

                is FlexBlock.NumberedItem -> {
                    Row(
                        modifier = Modifier.padding(start = (block.indent * 12).dp),
                        verticalAlignment = Alignment.Top
                    ) {
                        Text(
                            text = "${block.number}.",
                            fontSize = if (compact) 11.5.sp else 12.5.sp,
                            fontWeight = FontWeight.SemiBold,
                            fontFamily = FontFamily.Monospace,
                            color = BrandPrimary,
                            modifier = Modifier.padding(end = 6.dp)
                        )
                        Text(
                            text = parseInlineMarkdown(block.text, codeBg, codeFg, linkColor),
                            fontSize = bodyFontSize,
                            lineHeight = if (compact) 17.sp else 20.sp,
                            color = bodyColor,
                            maxLines = if (compact) 2 else Int.MAX_VALUE,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f)
                        )
                    }
                }

                is FlexBlock.ChecklistItem -> {
                    Row(verticalAlignment = Alignment.Top, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Icon(
                            imageVector = if (block.checked) Icons.Default.CheckBox else Icons.Default.CheckBoxOutlineBlank,
                            contentDescription = null,
                            tint = if (block.checked) StatusDone else MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.size(16.dp).padding(top = 2.dp)
                        )
                        Text(
                            text = parseInlineMarkdown(block.text, codeBg, codeFg, linkColor),
                            fontSize = bodyFontSize,
                            color = if (block.checked) MaterialTheme.colorScheme.onSurfaceVariant else bodyColor,
                            textDecoration = if (block.checked) TextDecoration.LineThrough else TextDecoration.None,
                            modifier = Modifier.weight(1f)
                        )
                    }
                }

                is FlexBlock.Blockquote -> {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(8.dp))
                            .background(BrandPrimary.copy(alpha = 0.08f))
                            .padding(horizontal = 10.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .width(3.dp)
                                .heightIn(min = 18.dp)
                                .clip(RoundedCornerShape(2.dp))
                                .background(BrandPrimary)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = parseInlineMarkdown(block.text, codeBg, codeFg, linkColor),
                            fontSize = 12.5.sp,
                            fontStyle = FontStyle.Italic,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }

                is FlexBlock.CodeBlock -> {
                    FlexCodeBlockCard(
                        language = block.language,
                        code = block.code,
                        compact = compact
                    )
                }

                FlexBlock.Divider -> {
                    HorizontalDivider(
                        modifier = Modifier.padding(vertical = 2.dp),
                        color = MaterialTheme.colorScheme.outlineVariant
                    )
                }
            }
        }
    }
}

@Composable
private fun FlexCodeBlockCard(
    language: String?,
    code: String,
    compact: Boolean
) {
    val clipboard = LocalClipboardManager.current
    var copied by remember { mutableStateOf(false) }

    LaunchedEffect(copied) {
        if (copied) {
            delay(1800)
            copied = false
        }
    }

    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(10.dp),
        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.65f),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f))
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            if (!compact) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(MaterialTheme.colorScheme.surfaceVariant)
                        .padding(horizontal = 10.dp, vertical = 5.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = (language ?: "code").uppercase(),
                        fontSize = 10.sp,
                        fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.SemiBold,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(6.dp))
                            .clickable {
                                clipboard.setText(AnnotatedString(code))
                                copied = true
                            }
                            .padding(horizontal = 6.dp, vertical = 2.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Icon(
                            imageVector = if (copied) Icons.Default.Check else Icons.Default.ContentCopy,
                            contentDescription = stringResource(R.string.markdown_copy),
                            tint = if (copied) StatusDone else BrandPrimary,
                            modifier = Modifier.size(12.dp)
                        )
                        Text(
                            text = stringResource(if (copied) R.string.markdown_copied else R.string.markdown_copy),
                            fontSize = 10.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = if (copied) StatusDone else BrandPrimary
                        )
                    }
                }
            }
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState())
                    .padding(10.dp)
            ) {
                Text(
                    text = code,
                    fontSize = if (compact) 11.sp else 12.sp,
                    fontFamily = FontFamily.Monospace,
                    color = MaterialTheme.colorScheme.onSurface
                )
            }
        }
    }
}

@Composable
fun FlexMarkdownEditor(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    modifier: Modifier = Modifier,
    placeholder: String = "",
    minLines: Int = 5
) {
    var previewMode by remember { mutableStateOf(false) }

    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                FilterChip(
                    selected = !previewMode,
                    onClick = { previewMode = false },
                    label = { Text(stringResource(R.string.markdown_write), fontSize = 11.sp) }
                )
                FilterChip(
                    selected = previewMode,
                    onClick = { previewMode = true },
                    label = { Text(stringResource(R.string.markdown_preview), fontSize = 11.sp) }
                )
            }
            Text(
                text = stringResource(R.string.markdown_format_hint),
                fontSize = 10.sp,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }

        if (!previewMode) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                ToolbarChip("B", bold = true) { onValueChange(appendToken(value, "**bold**")) }
                ToolbarChip("I", italic = true) { onValueChange(appendToken(value, "*italic*")) }
                ToolbarChip("H3") { onValueChange(appendLinePrefix(value, "### ")) }
                ToolbarChip("• List") { onValueChange(appendLinePrefix(value, "- ")) }
                ToolbarChip("1. Step") { onValueChange(appendLinePrefix(value, "1. ")) }
                ToolbarChip("`code`", mono = true) { onValueChange(appendToken(value, "`code`")) }
                ToolbarChip("```", mono = true) { onValueChange(appendLinePrefix(value, "```\n\n```")) }
            }

            OutlinedTextField(
                value = value,
                onValueChange = onValueChange,
                label = { Text(label, fontSize = 12.sp) },
                placeholder = if (placeholder.isNotEmpty()) {
                    { Text(placeholder, fontSize = 12.sp) }
                } else null,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp),
                minLines = minLines,
                maxLines = 12,
                textStyle = LocalTextStyle.current.copy(
                    fontFamily = FontFamily.Monospace,
                    fontSize = 13.sp
                )
            )
        } else {
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 120.dp, max = 320.dp),
                shape = RoundedCornerShape(12.dp),
                color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.45f),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .verticalScroll(rememberScrollState())
                        .padding(12.dp)
                ) {
                    if (value.isBlank()) {
                        Text(
                            text = stringResource(R.string.markdown_empty_preview),
                            fontSize = 12.5.sp,
                            fontStyle = FontStyle.Italic,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    } else {
                        FlexMarkdownView(content = value)
                    }
                }
            }
        }
    }
}

@Composable
private fun ToolbarChip(
    label: String,
    bold: Boolean = false,
    italic: Boolean = false,
    mono: Boolean = false,
    onClick: () -> Unit
) {
    Surface(
        shape = RoundedCornerShape(6.dp),
        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.7f),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f)),
        modifier = Modifier.clickable(onClick = onClick)
    ) {
        Text(
            text = label,
            fontSize = 11.sp,
            fontWeight = if (bold) FontWeight.Bold else FontWeight.Medium,
            fontStyle = if (italic) FontStyle.Italic else FontStyle.Normal,
            fontFamily = if (mono) FontFamily.Monospace else FontFamily.Default,
            color = MaterialTheme.colorScheme.onSurface,
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp)
        )
    }
}

private fun appendToken(text: String, token: String): String {
    val sep = if (text.isNotEmpty() && !text.endsWith(" ") && !text.endsWith("\n")) " " else ""
    return text + sep + token
}

private fun appendLinePrefix(text: String, prefix: String): String {
    val sep = if (text.isNotEmpty() && !text.endsWith("\n")) "\n" else ""
    return text + sep + prefix
}
