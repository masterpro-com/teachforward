// Safe Markdown + HTML renderer for UzFPS AI (fixes math < / > handling and drops dangerous tag contents)

export function escapeRichHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const DROP_CONTENT_TAGS = new Set(['script', 'style', 'iframe', 'object', 'embed', 'noscript']);
const ALLOWED_TAGS = new Set([
  'p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'del', 'strike', 'mark', 'small',
  'sub', 'sup', 'kbd', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote',
  'ul', 'ol', 'li', 'pre', 'code', 'hr', 'a', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td'
]);
const VOID_TAGS = new Set(['br', 'hr']);

export function sanitizeRichHtml(markup) {
  if (typeof document === 'undefined') return escapeRichHtml(markup);
  const template = document.createElement('template');
  template.innerHTML = String(markup || '');
  const safeUrl = value => {
    try {
      const url = new URL(String(value || '').trim(), window.location.href);
      return ['https:', 'http:', 'mailto:', 'tel:'].includes(url.protocol) ? url.href : '';
    } catch {
      return '';
    }
  };
  const clean = node => {
    if (node.nodeType === 3) return escapeRichHtml(node.nodeValue || '');
    if (node.nodeType !== 1) return '';
    const tag = node.tagName.toLowerCase();
    if (DROP_CONTENT_TAGS.has(tag)) return '';
    const children = Array.from(node.childNodes).map(clean).join('');
    if (!ALLOWED_TAGS.has(tag)) return children;
    let attrs = '';
    if (tag === 'a') {
      const href = safeUrl(node.getAttribute('href'));
      if (href) attrs += ` href="${escapeRichHtml(href)}" target="_blank" rel="noopener noreferrer"`;
    }
    if (VOID_TAGS.has(tag)) return `<${tag}${attrs}>`;
    return `<${tag}${attrs}>${children}</${tag}>`;
  };
  return Array.from(template.content.childNodes).map(clean).join('');
}

export function markdownToSafeHtml(value) {
  const tokens = [];
  const hold = html => `\u0000${tokens.push(html) - 1}\u0000`;
  let source = String(value || '').replace(/\r\n?/g, '\n');
  source = source.replace(/```([\w+-]*)\n([\s\S]*?)```/g, (_, _lang, code) => hold(`<pre><code>${escapeRichHtml(code.replace(/\n$/, ''))}</code></pre>`));
  source = source.replace(/`([^`\n]+)`/g, (_, code) => hold(`<code>${escapeRichHtml(code)}</code>`));
  // Match only real HTML tag names so math expressions like "a < b and c > d" stay intact
  source = source.replace(/<\/?[a-zA-Z][a-zA-Z0-9-]*(?:\s[^<>]*)?\/?>/g, tag => hold(tag));

  const inline = text => escapeRichHtml(text)
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
    .replace(/~~([^~\n]+)~~/g, '<del>$1</del>')
    .replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');

  const lines = source.split('\n');
  const out = [];
  let paragraph = [], listType = '', listItems = [];
  const flushParagraph = () => { if (paragraph.length) { out.push(`<p>${paragraph.map(inline).join('<br>')}</p>`); paragraph = []; } };
  const flushList = () => { if (listItems.length) { out.push(`<${listType}>${listItems.map(x => `<li>${inline(x)}</li>`).join('')}</${listType}>`); listItems = []; listType = ''; } };
  const isTableLine = line => /^\s*\|.*\|\s*$/.test(line);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i], trim = line.trim();
    if (!trim) { flushParagraph(); flushList(); continue; }
    const heading = trim.match(/^(#{1,6})\s+(.+)$/);
    if (heading) { flushParagraph(); flushList(); out.push(`<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`); continue; }
    if (trim.startsWith('>')) { flushParagraph(); flushList(); out.push(`<blockquote>${inline(trim.replace(/^>\s?/, ''))}</blockquote>`); continue; }
    const bullet = trim.match(/^[-*+]\s+(.+)$/), numbered = trim.match(/^\d+[.)]\s+(.+)$/);
    if (bullet || numbered) {
      flushParagraph();
      const type = numbered ? 'ol' : 'ul';
      if (listType && listType !== type) flushList();
      listType = type;
      listItems.push((bullet || numbered)[1]);
      continue;
    }
    if (isTableLine(line) && i + 1 < lines.length && /^\s*\|?\s*:?-{3,}/.test(lines[i + 1])) {
      flushParagraph(); flushList();
      const cells = v => v.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(x => x.trim());
      const headers = cells(line); i++;
      const rows = [];
      while (i + 1 < lines.length && isTableLine(lines[i + 1])) { i++; rows.push(cells(lines[i])); }
      out.push(`<table><thead><tr>${headers.map(x => `<th>${inline(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${headers.map((_, j) => `<td>${inline(r[j] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
      continue;
    }
    flushList();
    const tokenOnly = trim.match(/^\u0000(\d+)\u0000$/);
    if (tokenOnly && /^<pre>/i.test(tokens[Number(tokenOnly[1])] || '')) { flushParagraph(); out.push(trim); }
    else paragraph.push(line);
  }
  flushParagraph(); flushList();
  return sanitizeRichHtml(out.join('').replace(/\u0000(\d+)\u0000/g, (_, n) => tokens[Number(n)] ?? ''));
}
