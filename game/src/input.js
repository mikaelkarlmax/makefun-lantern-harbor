// Mouse + keyboard input. Actions are dispatched to main.js callbacks.
export function bindInput(root, onAction, onKey) {
  root.addEventListener("click", (event) => {
    const el = event.target.closest("[data-action]");
    if (!el || el.disabled) return;
    onAction(el.dataset.action, el.dataset);
  });
  window.addEventListener("keydown", (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    const handled = onKey(key, event);
    if (handled) event.preventDefault();
  });
}

export const LANE_KEYS = { q: 0, w: 1, e: 2 };
