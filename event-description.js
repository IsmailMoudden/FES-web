const tags = new Set(['P', 'DIV', 'BR', 'H2', 'H3', 'B', 'STRONG', 'I', 'EM', 'U', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'A', 'CODE', 'PRE']);
const discarded = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'IFRAME', 'OBJECT', 'SVG', 'MATH']);

export function safeEventLink(value) {
  const url = String(value ?? '').trim();
  return /^(https?:\/\/|mailto:)/i.test(url) && URL.canParse(url) ? url : '';
}

export function cleanEventMarkup(markup) {
  const template = document.createElement('template');
  template.innerHTML = markup;
  const result = document.createDocumentFragment();
  function copy(source, target) {
    for (const child of source.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        target.append(child.textContent);
      } else if (child.nodeType === Node.ELEMENT_NODE && !discarded.has(child.tagName.toUpperCase())) {
        const tag = child.tagName.toUpperCase();
        const href = tag === 'A' ? safeEventLink(child.getAttribute('href')) : '';
        if (tags.has(tag) && (tag !== 'A' || href)) {
          const element = document.createElement(tag.toLowerCase());
          if (href) element.href = href;
          copy(child, element);
          target.append(element);
        } else {
          copy(child, target);
        }
      }
    }
  }
  copy(template.content, result);
  return result;
}

export function fillEventDescription(container, { richDescription, description }) {
  container.replaceChildren();
  if (richDescription) container.append(cleanEventMarkup(richDescription));
  else container.textContent = description || '';
}

function appendMarkdownInline(target, text) {
  const tokens = /(`[^`\n]+`|\[[^\]\n]+\]\([^\s)]+\)|\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*|_[^_\n]+_)/g;
  let cursor = 0;
  for (const match of text.matchAll(tokens)) {
    const value = match[0];
    target.append(text.slice(cursor, match.index));
    cursor = match.index + value.length;
    if (value.startsWith('[')) {
      const split = value.lastIndexOf('](');
      const label = value.slice(1, split);
      const href = safeEventLink(value.slice(split + 2, -1));
      if (!href) {
        target.append(label);
        continue;
      }
      const link = document.createElement('a');
      link.href = href;
      link.textContent = label;
      target.append(link);
      continue;
    }
    const doubled = value.startsWith('**') || value.startsWith('__');
    const trim = doubled ? 2 : 1;
    const element = document.createElement(value.startsWith('`') ? 'code' : doubled ? 'strong' : 'em');
    element.textContent = value.slice(trim, -trim);
    target.append(element);
  }
  target.append(text.slice(cursor));
}

export function markdownToEventMarkup(markdown) {
  const fragment = document.createDocumentFragment();
  const lines = markdown.replaceAll('\r\n', '\n').replaceAll('\r', '\n').split('\n');
  let block;
  let kind;
  let code;
  const start = tag => {
    block = document.createElement(tag);
    kind = tag;
    fragment.append(block);
    return block;
  };
  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      if (code) {
        code = null;
        kind = null;
      } else {
        code = document.createElement('code');
        start('pre').append(code);
      }
      continue;
    }
    if (code) {
      code.append(line + '\n');
      continue;
    }
    if (!line.trim()) {
      kind = null;
      continue;
    }
    const heading = /^\s*(#{1,6})\s+(.+)$/.exec(line);
    if (heading) {
      appendMarkdownInline(start(heading[1].length < 3 ? 'h2' : 'h3'), heading[2]);
      kind = null;
      continue;
    }
    const item = /^\s*([-+*]|\d+[.)])\s+(.+)$/.exec(line);
    if (item) {
      const tag = /^\d/.test(item[1]) ? 'ol' : 'ul';
      if (kind !== tag) start(tag);
      const li = document.createElement('li');
      appendMarkdownInline(li, item[2]);
      block.append(li);
      continue;
    }
    const quote = /^\s*>\s?(.*)$/.exec(line);
    const tag = quote ? 'blockquote' : 'p';
    if (kind !== tag) start(tag);
    else block.append(document.createElement('br'));
    appendMarkdownInline(block, quote ? quote[1] : line);
  }
  return fragment;
}
