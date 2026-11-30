/**
 * Small DOM helpers shared by the plugin's windows (catalog, dashboard,
 * comparison).
 */

export const HTML_NS = "http://www.w3.org/1999/xhtml";

export function el<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  tag: K,
  props: { class?: string; text?: string; title?: string } = {},
  children: Node[] = [],
): HTMLElementTagNameMap[K] {
  const e = doc.createElementNS(HTML_NS, tag) as HTMLElementTagNameMap[K];
  if (props.class) e.className = props.class;
  if (props.text !== undefined) e.textContent = props.text;
  if (props.title) e.title = props.title;
  for (const c of children) e.appendChild(c);
  return e;
}

/**
 * Drop-down list. HTML <select> pop-ups are not drawn properly in Zotero's
 * chrome dialogs (the options appear as loose text over the window), so a
 * XUL menulist is used whenever the window provides one.
 */
/** Delay after a menulist popup has closed before acting on the choice. */
const POPUP_SETTLE_MS = 120;

export function dropdown(
  doc: Document,
  options: Array<{ value: string; label: string }>,
  value: string,
  onChange: (value: string) => void,
  props: { title?: string; disabled?: boolean } = {},
): Element {
  const w = doc.defaultView as any;
  if (w?.MozXULElement && typeof (doc as any).createXULElement === "function") {
    const list = (doc as any).createXULElement("menulist");
    const popup = (doc as any).createXULElement("menupopup");
    for (const o of options) {
      const item = (doc as any).createXULElement("menuitem");
      item.setAttribute("label", o.label);
      item.setAttribute("value", o.value);
      popup.appendChild(item);
    }
    list.appendChild(popup);
    list.classList.add("zgt-dropdown");
    if (props.title) {
      list.setAttribute("tooltiptext", props.title);
      list.setAttribute("aria-label", props.title);
    }
    if (props.disabled) list.setAttribute("disabled", "true");
    list.setAttribute("value", value);
    // The custom element selects the item once it is connected.
    w.setTimeout(() => {
      try {
        list.value = value;
      } catch {
        /* not upgraded yet */
      }
    }, 0);
    // Callers usually re-render and so remove this menulist. Doing that
    // while its popup is still closing (macOS fades it out) leaves the
    // popup's items painted on screen, so wait until it has fully closed.
    list.addEventListener("command", () => {
      const v = String(list.value);
      const fire = () => w.setTimeout(() => onChange(v), POPUP_SETTLE_MS);
      if (list.open || popup.state === "hiding" || popup.state === "open")
        popup.addEventListener("popuphidden", fire, { once: true });
      else fire();
    });
    return list;
  }
  const sel = el(doc, "select", { title: props.title });
  if (props.title) sel.setAttribute("aria-label", props.title);
  for (const o of options) {
    const opt = el(doc, "option", { text: o.label });
    opt.value = o.value;
    opt.selected = o.value === value;
    sel.appendChild(opt);
  }
  sel.disabled = !!props.disabled;
  sel.addEventListener("change", () => onChange(sel.value));
  return sel;
}

const FOCUS_ATTR = "data-fk";

/**
 * Make a non-button element usable from the keyboard: focusable, announced
 * with a role, activated by Enter (and Space for buttons). The optional
 * key lets restoreFocus() find it again after a re-render.
 */
export function activatable<T extends HTMLElement>(
  e: T,
  onActivate: () => void,
  opts: { role?: "button" | "link"; key?: string; pressed?: boolean } = {},
): T {
  const role = opts.role ?? "button";
  e.tabIndex = 0;
  e.setAttribute("role", role);
  if (opts.pressed !== undefined)
    e.setAttribute("aria-pressed", String(opts.pressed));
  if (opts.key) e.setAttribute(FOCUS_ATTR, opts.key);
  e.addEventListener("click", onActivate);
  e.addEventListener("keydown", (ev: KeyboardEvent) => {
    if (ev.key === "Enter" || (role === "button" && ev.key === " ")) {
      ev.preventDefault();
      onActivate();
    }
  });
  return e;
}

/** Tag an element so restoreFocus() can focus it again after a re-render. */
export function focusKey<T extends Element>(e: T, key: string): T {
  e.setAttribute(FOCUS_ATTR, key);
  return e;
}

/** Key of the focused element, read before a re-render. */
export function currentFocusKey(doc: Document): string | undefined {
  return doc.activeElement?.getAttribute?.(FOCUS_ATTR) ?? undefined;
}

/** Focus the element with this key again (re-renders replace the DOM). */
export function restoreFocus(root: Element, key: string | undefined): void {
  if (!key) return;
  for (const e of root.querySelectorAll(`[${FOCUS_ATTR}]`))
    if (e.getAttribute(FOCUS_ATTR) === key) {
      (e as HTMLElement).focus({ preventScroll: true });
      return;
    }
}

/** Search box with an accessible name (the placeholder is not one). */
export function searchBox(
  doc: Document,
  placeholder: string,
  value: string,
): HTMLInputElement {
  const s = el(doc, "input");
  s.type = "search";
  s.placeholder = placeholder;
  s.setAttribute("aria-label", placeholder);
  s.value = value;
  return s;
}

export function button(
  doc: Document,
  text: string,
  onClick: () => void,
  opts: { primary?: boolean; disabled?: boolean; title?: string } = {},
): HTMLButtonElement {
  const b = el(doc, "button", { text, title: opts.title });
  if (opts.primary) b.classList.add("primary");
  b.disabled = !!opts.disabled;
  b.addEventListener("click", onClick);
  return b;
}
