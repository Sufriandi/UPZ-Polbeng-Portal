const BLOCKED_TAGS = new Set([
    'script',
    'iframe',
    'object',
    'embed',
    'svg',
    'math',
    'style',
    'link',
    'meta',
    'base',
    'form',
    'input',
    'button',
    'textarea',
    'select',
]);

const SAFE_URL_PROTOCOLS = ['http:', 'https:', 'mailto:', 'tel:'];

function isSafeUrl(rawUrl) {
    const trimmed = String(rawUrl || '').trim();
    if (!trimmed) return true;
    if (trimmed.startsWith('/') || trimmed.startsWith('#')) return true;

    const normalized = trimmed.replace(/[\u0000-\u001F\u007F\s]+/g, '');
    try {
        const parsed = new URL(normalized, window.location.origin);
        return SAFE_URL_PROTOCOLS.includes(parsed.protocol.toLowerCase());
    } catch {
        return false;
    }
}

export function sanitizeHtml(dirtyHtml) {
    if (!dirtyHtml || typeof dirtyHtml !== 'string') return '';
    if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
        return dirtyHtml.replace(/<\s*script\b[^>]*>.*?<\s*\/\s*script\s*>/gis, '');
    }

    const doc = new DOMParser().parseFromString(dirtyHtml, 'text/html');
    const elements = Array.from(doc.body.querySelectorAll('*'));
    for (const el of elements) {
        const tag = el.tagName.toLowerCase();
        if (BLOCKED_TAGS.has(tag)) {
            el.remove();
            continue;
        }

        const attrs = Array.from(el.attributes);
        for (const attr of attrs) {
            const name = attr.name.toLowerCase();
            if (name.startsWith('on') || name === 'srcdoc') {
                el.removeAttribute(attr.name);
                continue;
            }
            if (name === 'href' || name === 'src' || name === 'xlink:href') {
                if (!isSafeUrl(attr.value)) {
                    el.removeAttribute(attr.name);
                }
            }
        }

        if (tag === 'a' && el.getAttribute('target') === '_blank') {
            el.setAttribute('rel', 'noopener noreferrer');
        }
    }

    return doc.body.innerHTML;
}
