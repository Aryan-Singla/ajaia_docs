import { slugifyFilename } from './format';

export function htmlToMarkdown(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');

  function nodeToMd(node: Node, listContext?: { type: 'ul' | 'ol'; index: number }): string {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.textContent || '';
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return '';
    }

    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (tag === 'br') return '\n';
    if (tag === 'hr') return '\n---\n\n';

    const childrenText = Array.from(el.childNodes)
      .map((child) => nodeToMd(child))
      .join('');

    switch (tag) {
      case 'h1':
        return `# ${childrenText.trim()}\n\n`;
      case 'h2':
        return `## ${childrenText.trim()}\n\n`;
      case 'h3':
        return `### ${childrenText.trim()}\n\n`;
      case 'h4':
        return `#### ${childrenText.trim()}\n\n`;
      case 'p':
        return childrenText.trim() ? `${childrenText.trim()}\n\n` : '\n';
      case 'strong':
      case 'b':
        return `**${childrenText}**`;
      case 'em':
      case 'i':
        return `*${childrenText}*`;
      case 'u':
        return `<u>${childrenText}</u>`;
      case 's':
      case 'strike':
        return `~~${childrenText}~~`;
      case 'code':
        return el.parentElement?.tagName.toLowerCase() === 'pre'
          ? childrenText
          : `\`${childrenText}\``;
      case 'pre':
        return `\`\`\`\n${el.textContent || ''}\n\`\`\`\n\n`;
      case 'blockquote':
        return (
          childrenText
            .trim()
            .split('\n')
            .map((line) => `> ${line}`)
            .join('\n') + '\n\n'
        );
      case 'a': {
        const href = el.getAttribute('href') || '';
        return href ? `[${childrenText}](${href})` : childrenText;
      }
      case 'ul': {
        const items = Array.from(el.children)
          .filter((c) => c.tagName.toLowerCase() === 'li')
          .map((li) => nodeToMd(li, { type: 'ul', index: 0 }))
          .join('');
        return `${items}\n`;
      }
      case 'ol': {
        const items = Array.from(el.children)
          .filter((c) => c.tagName.toLowerCase() === 'li')
          .map((li, idx) => nodeToMd(li, { type: 'ol', index: idx + 1 }))
          .join('');
        return `${items}\n`;
      }
      case 'li': {
        const prefix = listContext?.type === 'ol' ? `${listContext.index}. ` : '- ';
        const cleaned = childrenText.trim().replace(/\n{2,}/g, '\n  ');
        return `${prefix}${cleaned}\n`;
      }
      default:
        return childrenText;
    }
  }

  return Array.from(doc.body.childNodes)
    .map((n) => nodeToMd(n))
    .join('')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function downloadFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportAsMarkdown(title: string, html: string): void {
  const md = htmlToMarkdown(html);
  const content = md.startsWith(`# ${title}`) ? md : `# ${title}\n\n${md}`;
  downloadFile(`${slugifyFilename(title)}.md`, content, 'text/markdown;charset=utf-8');
}

export function exportAsHtml(title: string, html: string): void {
  const safeTitle = title
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const fullHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${safeTitle}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; max-width: 760px; margin: 48px auto; padding: 0 24px; color: #1f1f1f; line-height: 1.65; }
    h1, h2, h3 { color: #111827; line-height: 1.3; }
    blockquote { border-left: 3px solid #2563eb; margin: 1em 0; padding: 0.4em 1em; background: #f8fafc; }
    code { background: #f1f5f9; padding: 0.15em 0.35em; border-radius: 4px; }
    pre { background: #0f172a; color: #e2e8f0; padding: 1em; border-radius: 8px; overflow-x: auto; }
  </style>
</head>
<body>
${html}
</body>
</html>`;
  downloadFile(`${slugifyFilename(title)}.html`, fullHtml, 'text/html;charset=utf-8');
}
