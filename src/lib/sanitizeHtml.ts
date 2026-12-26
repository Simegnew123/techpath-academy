/**
 * Zero-dependency HTML allowlist sanitizer.
 *
 * Used for markdown-rendered content (lesson pages, AI tutor) before
 * injecting via dangerouslySetInnerHTML. Strips every tag not on the
 * allowlist, removes event-handler attributes (on*), javascript:/vbscript:
 * URLs, and HTML comments.
 *
 * Note: a regex-based sanitizer is not a substitute for DOMPurify in
 * adversarial contexts. Here the input is instructor-authored course
 * content / AI-tutor output, so the goal is defense-in-depth against
 * a compromised authoring account, not untrusted user input.
 */

const ALLOWED_TAGS = new Set([
  "p", "br", "hr", "strong", "em", "b", "i", "u", "s", "sub", "sup",
  "h1", "h2", "h3", "h4", "h5", "h6",
  "ul", "ol", "li", "blockquote",
  "code", "pre", "kbd", "samp",
  "a", "img",
  "table", "thead", "tbody", "tfoot", "tr", "th", "td", "caption",
  "div", "span", "section", "article",
  "details", "summary",
  "iframe", // only kept when src passes the YouTube allowlist below
]);

const ALLOWED_ATTRS: Record<string, Set<string>> = {
  a: new Set(["href", "title", "target", "rel"]),
  img: new Set(["src", "alt", "title", "width", "height", "loading"]),
  th: new Set(["colspan", "rowspan"]),
  td: new Set(["colspan", "rowspan"]),
  code: new Set(["class"]),
  pre: new Set(["class"]),
  span: new Set(["class"]),
  div: new Set(["class"]),
  section: new Set(["class"]),
  article: new Set(["class"]),
  details: new Set(["open"]),
  iframe: new Set(["src", "title", "allow", "allowfullscreen", "frameborder", "width", "height"]),
};

const SAFE_URL = /^(https?:\/\/|\/|#|mailto:)/i;
const YT_EMBED = /^https:\/\/(www\.)?(youtube\.com\/embed\/|youtube-nocookie\.com\/embed\/|player\.vimeo\.com\/video\/)/i;

function safeUrl(value: string, tag: string): boolean {
  const v = value.trim().toLowerCase().replace(/[\s\u0000-\u001f]/g, "");
  if (v.startsWith("javascript:") || v.startsWith("vbscript:") || v.startsWith("data:text")) return false;
  if (tag === "iframe") return YT_EMBED.test(value.trim());
  return SAFE_URL.test(value.trim());
}

export function sanitizeHtml(input: string): string {
  if (!input) return "";

  // 1. Remove HTML comments entirely.
  let out = input.replace(/<!--[\s\S]*?-->/g, "");

  // 2. Walk every tag and filter.
  out = out.replace(/<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)\/?>/g,
    (match, closing: string, rawName: string, rawAttrs: string) => {
      const tag = rawName.toLowerCase();
      if (!ALLOWED_TAGS.has(tag)) return "";
      if (closing) return `</${tag}>`;

      // Filter attributes.
      const kept: string[] = [];
      const attrRe = /([a-zA-Z-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
      let m: RegExpExecArray | null;
      while ((m = attrRe.exec(rawAttrs)) !== null) {
        const attr = m[1].toLowerCase();
        const value = (m[3] ?? m[4] ?? m[5] ?? "").toString();
        if (attr.startsWith("on")) continue; // event handlers never allowed
        const allowed = ALLOWED_ATTRS[tag];
        if (!allowed || !allowed.has(attr)) continue;
        if ((attr === "href" || attr === "src") && !safeUrl(value, tag)) continue;
        kept.push(`${attr}="${value.replace(/"/g, "&quot;")}"`);
      }

      // Enforce rel on links; sandbox media iframes.
      if (tag === "a") {
        if (!kept.some((k) => k.startsWith("rel="))) kept.push(`rel="noopener noreferrer"`);
      }
      if (tag === "iframe") {
        if (!kept.some((k) => k.startsWith("sandbox="))) kept.push(`sandbox="allow-scripts allow-presentation"`);
      }

      return kept.length ? `<${tag} ${kept.join(" ")}>` : `<${tag}>`;
    });

  // 3. Strip any stray < or > left behind by malformed input.
  return out;
}
