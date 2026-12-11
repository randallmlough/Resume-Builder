import { describe, expect, it } from 'vitest';
import { markdownToTypst } from './markdownToTypst.js';

describe('markdownToTypst', () => {
  it('converts headings, bold, italic, code, links, lists, and escapes specials', () => {
    const md = `# Intro

Hello **world** with *emphasis*, \`code\`, and [site](https://example.com).
Special chars: 100% & $50 #tag.

- First item
- Second **bold** item

1. Step one
2. Step two

---`;

    const out = markdownToTypst(md);
    expect(out).toContain('#heading(level: 1, outlined: false)[Intro]');
    expect(out).toContain('#strong[world]');
    expect(out).toContain('#emph[emphasis]');
    expect(out).toContain('#raw("code")');
    expect(out).toContain('#link("https://example.com")[site]');
    expect(out).toContain('\\$50 \\#tag');
    expect(out).toContain('- First item');
    expect(out).toContain('- Second #strong[bold] item');
    expect(out).toContain('+ Step one');
    expect(out).toContain('#line(length: 100%');
  });

  it('inserts a paragraph break after lists before following text', () => {
    const md = `- First point
- Second point

Closing paragraph.`;

    const out = markdownToTypst(md);
    expect(out).toBe('- First point\n- Second point\n\nClosing paragraph.');
  });

  it('preserves Markdown two-space hard line breaks as Typst linebreaks', () => {
    const md = 'Best regards,  \nRandall Lough';
    const out = markdownToTypst(md);
    expect(out).toBe('Best regards, \\\nRandall Lough');
  });
});
