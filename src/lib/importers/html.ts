// Extract ordered heading/paragraph blocks from an (X)HTML document.
import type { Block } from './chapters';

const BLOCK_TAGS = new Set(['p', 'div', 'li', 'blockquote', 'pre', 'section', 'article', 'td', 'dd', 'dt', 'figcaption']);
const HEADING_TAGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
const SKIP_TAGS = new Set(['script', 'style', 'head', 'title', 'nav', 'rt', 'rp', 'noscript', 'svg', 'math']);

function textWithBreaks(node: Node, out: string[]): void {
  node.childNodes.forEach((child) => {
    if (child.nodeType === 3) out.push(child.nodeValue ?? '');
    else if (child.nodeType === 1) {
      const el = child as Element;
      const tag = el.localName.toLowerCase();
      if (SKIP_TAGS.has(tag)) return;
      if (tag === 'br') out.push('\n');
      else textWithBreaks(el, out);
    }
  });
}

function hasBlockChild(el: Element): boolean {
  for (const c of Array.from(el.children)) {
    const tag = c.localName.toLowerCase();
    if (BLOCK_TAGS.has(tag) || HEADING_TAGS.has(tag)) return true;
  }
  return false;
}

export function htmlBlocks(root: Element): Block[] {
  const blocks: Block[] = [];
  const pushText = (kind: Block['kind'], raw: string) => {
    for (const line of raw.split('\n')) {
      const t = line.replace(/\s+/g, (m) => (m.includes('\u3000') ? m : ' ')).trim();
      if (t) blocks.push({ kind, text: t });
    }
  };
  const walk = (el: Element) => {
    const tag = el.localName.toLowerCase();
    if (SKIP_TAGS.has(tag)) return;
    if (HEADING_TAGS.has(tag)) {
      const parts: string[] = [];
      textWithBreaks(el, parts);
      const t = parts.join('').replace(/\s+/g, ' ').trim();
      if (t) blocks.push({ kind: 'h', text: t });
      return;
    }
    if ((BLOCK_TAGS.has(tag) || tag === 'body') && !hasBlockChild(el)) {
      const parts: string[] = [];
      textWithBreaks(el, parts);
      pushText('p', parts.join(''));
      return;
    }
    // Mixed content: walk element children, but keep loose text runs between them.
    let loose: string[] = [];
    const flush = () => {
      if (loose.length) pushText('p', loose.join(''));
      loose = [];
    };
    el.childNodes.forEach((c) => {
      if (c.nodeType === 3) loose.push(c.nodeValue ?? '');
      else if (c.nodeType === 1) {
        const ce = c as Element;
        const ctag = ce.localName.toLowerCase();
        if (BLOCK_TAGS.has(ctag) || HEADING_TAGS.has(ctag) || hasBlockChild(ce)) {
          flush();
          walk(ce);
        } else if (ctag === 'br') loose.push('\n');
        else if (!SKIP_TAGS.has(ctag)) textWithBreaks(ce, loose);
      }
    });
    flush();
  };
  walk(root);
  return blocks;
}
