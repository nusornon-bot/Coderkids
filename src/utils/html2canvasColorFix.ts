const COLOR_FN_NAMES = ['oklch', 'oklab', 'color-mix', 'lch', 'lab', 'color'] as const;

export const UNSUPPORTED_COLOR_FN_REGEX = /\b(?:oklch|oklab|color-mix|lch|lab|color)\(/i;

export const COLOR_BEARING_CSS_PROPS = [
  'color',
  'background-color',
  'background-image',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'outline-color',
  'text-decoration-color',
  'text-shadow',
  'box-shadow',
  'fill',
  'stroke',
  'caret-color',
  'column-rule-color',
  '-webkit-text-stroke-color',
  'stop-color',
  'flood-color',
  'lighting-color',
] as const;

export type CssColorResolver = (colorFnExpr: string) => string;

/**
 * Replaces modern CSS Color 4/5 functions (oklch, oklab, color-mix, lch, lab, color)
 * inside a CSS property value string using a balanced-parenthesis scanner.
 */
export function sanitizeCssColorValue(
  cssValue: string,
  resolveColor: CssColorResolver
): string {
  if (!cssValue || !UNSUPPORTED_COLOR_FN_REGEX.test(cssValue)) {
    return cssValue;
  }

  // Strip CSS gradient color-interpolation hints like "in oklab" / "in oklch"
  let input = cssValue.replace(/\b(?:linear|radial|conic)-gradient\(\s*in\s+(?:oklch|oklab|lch|lab|srgb|hsl|hwb)(?:\s+(?:shorter|longer|increasing|decreasing)\s+hue)?\s*,/gi, (match) => {
    const fnName = match.slice(0, match.indexOf('('));
    return `${fnName}(`;
  });

  let result = '';
  let i = 0;

  while (i < input.length) {
    let matchedName: string | null = null;

    for (const name of COLOR_FN_NAMES) {
      const slice = input.slice(i, i + name.length + 1).toLowerCase();
      if (slice === `${name}(`) {
        const prevChar = i > 0 ? input[i - 1] : '';
        // Ensure word boundary before function name (not part of e.g. my-color() or var(--color-))
        if (!/[a-z0-9_-]/i.test(prevChar)) {
          matchedName = name;
          break;
        }
      }
    }

    if (!matchedName) {
      result += input[i];
      i += 1;
      continue;
    }

    // Walk balanced parentheses to extract the full color function expression
    let depth = 0;
    let end = i + matchedName.length;
    while (end < input.length) {
      const ch = input[end];
      if (ch === '(') depth += 1;
      else if (ch === ')') {
        depth -= 1;
        if (depth === 0) {
          end += 1;
          break;
        }
      }
      end += 1;
    }

    const expr = input.slice(i, end);
    // Keep expressions referencing unresolved CSS variables intact in raw stylesheet text
    if (/\bvar\(/i.test(expr)) {
      result += expr;
    } else {
      result += resolveColor(expr);
    }
    i = end;
  }

  return result;
}

/**
 * Creates a browser-native 1x1 canvas pixel converter from any CSS color expression
 * (including oklch, oklab, color-mix) into standard rgb()/rgba() supported by html2canvas.
 */
export function createCanvasColorResolver(doc: Document): CssColorResolver {
  const canvas = doc.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const cache = new Map<string, string>();

  return (expr: string): string => {
    const cached = cache.get(expr);
    if (cached) return cached;

    if (!ctx) return 'rgb(15, 23, 42)';

    try {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = 'rgba(0, 0, 0, 0)';
      ctx.fillStyle = expr;
      ctx.fillRect(0, 0, 1, 1);
      const data = ctx.getImageData(0, 0, 1, 1).data;
      const r = data[0];
      const g = data[1];
      const b = data[2];
      const a = data[3];

      const resolved =
        a === 255
          ? `rgb(${r}, ${g}, ${b})`
          : a === 0
          ? 'rgba(0, 0, 0, 0)'
          : `rgba(${r}, ${g}, ${b}, ${Number((a / 255).toFixed(3))})`;

      cache.set(expr, resolved);
      return resolved;
    } catch {
      return 'rgb(15, 23, 42)';
    }
  };
}

/**
 * Normalizes all computed CSS colors on the cloned document subtree inside html2canvas's
 * `onclone` hook so Tailwind v4 oklch()/oklab()/color-mix() colors never trigger parser errors.
 */
export function normalizeClonedDocForHtml2Canvas(
  clonedDoc: Document,
  clonedTarget: HTMLElement | null,
  customResolver?: CssColorResolver
): void {
  const view = clonedDoc.defaultView;
  if (!view) return;

  const resolveColor = customResolver || createCanvasColorResolver(clonedDoc);

  // 1. Sanitize literal oklch/oklab declarations inside inline <style> tags
  const styleElements = clonedDoc.querySelectorAll('style');
  styleElements.forEach((styleEl) => {
    if (styleEl.textContent && UNSUPPORTED_COLOR_FN_REGEX.test(styleEl.textContent)) {
      styleEl.textContent = sanitizeCssColorValue(styleEl.textContent, resolveColor);
    }
  });

  // 2. Collect root, ancestors, target, and all descendants
  const elementsToFix = new Set<Element>();
  if (clonedDoc.documentElement) elementsToFix.add(clonedDoc.documentElement);
  if (clonedDoc.body) elementsToFix.add(clonedDoc.body);

  let cursor: HTMLElement | null = clonedTarget;
  while (cursor) {
    elementsToFix.add(cursor);
    cursor = cursor.parentElement;
  }

  if (clonedTarget) {
    clonedTarget.querySelectorAll('*').forEach((node) => elementsToFix.add(node));
  }

  // 3. Freeze any computed color property containing unsupported color functions as rgb/rgba
  elementsToFix.forEach((el) => {
    const stylable = el as HTMLElement | SVGElement;
    if (!stylable.style) return;

    const computed = view.getComputedStyle(el);
    for (const prop of COLOR_BEARING_CSS_PROPS) {
      const val = computed.getPropertyValue(prop);
      if (val && UNSUPPORTED_COLOR_FN_REGEX.test(val)) {
        const safeVal = sanitizeCssColorValue(val, resolveColor);
        stylable.style.setProperty(prop, safeVal, 'important');
      }
    }
  });
}
