const tags = new Set(['P', 'DIV', 'BR', 'H2', 'H3', 'B', 'STRONG', 'I', 'EM', 'U', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'A']);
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
