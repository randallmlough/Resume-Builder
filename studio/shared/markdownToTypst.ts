/**
 * Converts Markdown (used for cover letter body) to clean Typst markup.
 * Supports headings (#, ##, ###), bold (**text**), italic (*text* / _text_),
 * inline code (`code`), links ([label](url)), unordered/ordered lists,
 * and thematic breaks (---).
 */

export function escapeTypstText(text: string): string {
  return text.replace(/([\\#*_`$<>\[\]@~])/g, '\\$1');
}

function escapeTypstString(str: string): string {
  return str.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function convertInline(text: string): string {
  // Tokenize inline markdown constructs cleanly without nested regex corruption
  const tokenRegex =
    /(`[^`]+`)|(\[([^\]]+)\]\(([^)]+)\))|(\*\*\*([^*]+)\*\*\*)|(\*\*([^*]+)\*\*)|(__([^_]+)__)|(\*([^*]+)\*)|(_([^_]+)_)/g;

  let result = '';
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      result += escapeTypstText(text.slice(lastIndex, match.index));
    }

    if (match[1]) {
      // Inline code
      const code = match[1].slice(1, -1);
      result += `#raw("${escapeTypstString(code)}")`;
    } else if (match[2]) {
      // Link
      const label = convertInline(match[3]);
      const dest = escapeTypstString(match[4].trim());
      result += `#link("${dest}")[${label}]`;
    } else if (match[5]) {
      // Bold + Italic
      result += `#strong[#emph[${convertInline(match[6])}]]`;
    } else if (match[7] || match[9]) {
      // Bold
      const inner = match[8] ?? match[10];
      result += `#strong[${convertInline(inner)}]`;
    } else if (match[11] || match[13]) {
      // Italic
      const inner = match[12] ?? match[14];
      result += `#emph[${convertInline(inner)}]`;
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    result += escapeTypstText(text.slice(lastIndex));
  }

  return result;
}

export function markdownToTypst(markdown: string): string {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let paragraphBuffer: Array<{ text: string; hardBreak: boolean }> = [];
  let inList = false;

  const flushParagraph = () => {
    if (paragraphBuffer.length > 0) {
      let joined = '';
      for (let i = 0; i < paragraphBuffer.length; i++) {
        const { text, hardBreak } = paragraphBuffer[i];
        joined += convertInline(text.trim());
        if (i < paragraphBuffer.length - 1) {
          joined += hardBreak ? ' \\\n' : ' ';
        }
      }
      out.push(joined);
      out.push('');
      paragraphBuffer = [];
    }
  };

  const endList = () => {
    if (inList) {
      out.push('');
      inList = false;
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (trimmed === '') {
      flushParagraph();
      endList();
      continue;
    }

    // Thematic break
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      flushParagraph();
      endList();
      out.push('#v(4pt)#line(length: 100%, stroke: 0.4pt + luma(160))#v(4pt)');
      out.push('');
      continue;
    }

    // Headings
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      flushParagraph();
      endList();
      const level = headingMatch[1].length;
      const sizes = ['12pt', '11.2pt', '10.6pt', '10.3pt'];
      const size = sizes[level - 1] ?? '10.3pt';
      out.push(
        `#block(sticky: true, above: 18pt, below: 8pt)[#text(size: ${size}, weight: "bold")[${convertInline(headingMatch[2])}]]`
      );
      out.push('');
      continue;
    }

    // Unordered list item (preserve nesting by 2-space indents)
    const ulMatch = rawLine.match(/^(\s*)[-*+]\s+(.+)$/);
    if (ulMatch) {
      flushParagraph();
      inList = true;
      const indent = ' '.repeat(ulMatch[1].length);
      out.push(`${indent}- ${convertInline(ulMatch[2])}`);
      continue;
    }

    // Ordered list item
    const olMatch = rawLine.match(/^(\s*)\d+\.\s+(.+)$/);
    if (olMatch) {
      flushParagraph();
      inList = true;
      const indent = ' '.repeat(olMatch[1].length);
      out.push(`${indent}+ ${convertInline(olMatch[2])}`);
      continue;
    }

    endList();

    // Hard line break with trailing two spaces
    if (rawLine.endsWith('  ')) {
      paragraphBuffer.push({ text: rawLine.trimEnd(), hardBreak: true });
    } else {
      paragraphBuffer.push({ text: rawLine, hardBreak: false });
    }
  }

  flushParagraph();
  return out.join('\n').trim();
}
