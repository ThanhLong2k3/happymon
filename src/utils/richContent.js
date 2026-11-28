const allowedTags = new Set([
  "p", "br", "strong", "b", "em", "i", "u", "s", "del", "strike",
  "ul", "ol", "li", "h1", "h2", "h3", "h4", "blockquote", "a", "img",
  "hr", "code", "pre", "span", "mark",
  "table", "thead", "tbody", "tr", "th", "td",
]);
const discardedTags = new Set(["script", "style", "iframe", "object", "embed", "svg", "math"]);

const SAFE_ALIGN_VALUES = new Set(["left", "center", "right", "justify"]);
const SAFE_COLOR_PATTERN = /^(#[0-9a-f]{3,8}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)|rgba\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*(0|1|0?\.\d+)\s*\)|[a-z]{3,20})$/i;

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function safeUrl(value, kind) {
  const url = String(value || "").trim();
  if (/^(https?:\/\/|\/|\.\/|\.\.\/|#)/i.test(url)) return url;
  if (kind === "href" && /^(mailto:|tel:)/i.test(url)) return url;
  return "";
}

function sanitizeInlineStyle(node, tag) {
  const rawStyle = node.getAttribute("style");
  if (!rawStyle) return "";
  const safeParts = [];

  for (const declaration of rawStyle.split(";")) {
    const colonIndex = declaration.indexOf(":");
    if (colonIndex === -1) continue;
    const prop = declaration.slice(0, colonIndex).trim().toLowerCase();
    const val = declaration.slice(colonIndex + 1).trim();
    if (!val) continue;

    if (prop === "text-align" && SAFE_ALIGN_VALUES.has(val.toLowerCase())) {
      safeParts.push(`text-align: ${val.toLowerCase()}`);
    } else if ((prop === "color" || prop === "background-color") && SAFE_COLOR_PATTERN.test(val)) {
      safeParts.push(`${prop}: ${val}`);
    } else if (tag === "img" && prop === "width" && /^\d{1,4}(%|px)$/.test(val)) {
      safeParts.push(`width: ${val}`);
    }
  }

  return safeParts.length ? ` style="${escapeHtml(safeParts.join("; "))}"` : "";
}

export function sanitizeRichHtml(value = "") {
  const html = String(value || "");
  if (typeof DOMParser === "undefined") return escapeHtml(html);

  const document = new DOMParser().parseFromString(html, "text/html");
  function clean(node) {
    if (node.nodeType === Node.TEXT_NODE) return escapeHtml(node.nodeValue || "");
    if (node.nodeType !== Node.ELEMENT_NODE) return "";

    const tag = node.tagName.toLowerCase();
    if (discardedTags.has(tag)) return "";
    const children = Array.from(node.childNodes, clean).join("");
    if (!allowedTags.has(tag)) return children;

    if (tag === "img") {
      const src = safeUrl(node.getAttribute("src"), "src");
      if (!src) return "";
      const alt = escapeHtml(node.getAttribute("alt") || "");
      const styleAttr = sanitizeInlineStyle(node, tag);
      const widthAttr = node.getAttribute("width");
      const safeWidth = widthAttr && /^\d{1,4}%?$/.test(widthAttr.trim())
        ? ` width="${escapeHtml(widthAttr.trim())}"`
        : "";
      return `<img src="${escapeHtml(src)}" alt="${alt}"${safeWidth}${styleAttr}>`;
    }
    if (tag === "a") {
      const href = safeUrl(node.getAttribute("href"), "href");
      return href
        ? `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${children}</a>`
        : children;
    }
    if (tag === "br" || tag === "hr") return `<${tag}>`;

    const styleAttr = sanitizeInlineStyle(node, tag);
    if (tag === "td" || tag === "th") {
      const colspan = Number.parseInt(node.getAttribute("colspan"), 10);
      const rowspan = Number.parseInt(node.getAttribute("rowspan"), 10);
      const spanAttrs = [
        Number.isFinite(colspan) && colspan > 1 ? ` colspan="${colspan}"` : "",
        Number.isFinite(rowspan) && rowspan > 1 ? ` rowspan="${rowspan}"` : "",
      ].join("");
      return `<${tag}${spanAttrs}${styleAttr}>${children}</${tag}>`;
    }

    return `<${tag}${styleAttr}>${children}</${tag}>`;
  }

  return Array.from(document.body.childNodes, clean).join("");
}

export function toRichHtml(value = "") {
  const content = String(value || "");
  if (!content) return "";
  if (/<\/?[a-z][\s\S]*>/i.test(content)) return sanitizeRichHtml(content);
  return content
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${escapeHtml(paragraph).replaceAll("\n", "<br>")}</p>`)
    .join("");
}

export function richHtmlToText(value = "") {
  if (typeof DOMParser === "undefined") return String(value || "").replace(/<[^>]*>/g, " ");
  const document = new DOMParser().parseFromString(sanitizeRichHtml(value), "text/html");
  return document.body.textContent?.replace(/\s+/g, " ").trim() || "";
}
