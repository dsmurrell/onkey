// A dialog's keyboard focus: taken when it opens (its first control, or the one marked data-autofocus), kept inside while it's open (Tab and
// Shift-Tab go round), and given back to what had it when it closes. Without this the focus stayed on the page
// behind: Tab walked the hidden page, and a screen reader's user was never told a dialog had opened.
//   const dialog = useDialogFocus(!!open);   …   <div role="dialog" ref={dialog} tabIndex={-1}>
import { useEffect, useRef } from "react";

const CONTROLS = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function useDialogFocus(open: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!open || !el) return;
    const before = document.activeElement as HTMLElement | null;
    const controls = () => Array.from(el.querySelectorAll<HTMLElement>(CONTROLS)).filter(c => c.offsetParent !== null);
    // (the control marked data-autofocus, else the first. Not React's autoFocus: that takes the focus before
    // this runs, and what had it before the dialog is then unknown)
    (el.querySelector<HTMLElement>("[data-autofocus]") ?? controls()[0] ?? el).focus();
    const key = (e: KeyboardEvent) => {
      // (only the dialog on top: one opened over another, Report a problem over Setup, and each pulled the focus
      // back to itself)
      const all = document.querySelectorAll("[role=dialog]");
      if (e.key !== "Tab" || all[all.length - 1] !== el) return;
      const list = controls(), at = document.activeElement;
      const edge = e.shiftKey ? list[0] : list[list.length - 1];
      if (!list.length || at === edge || !el.contains(at)) {
        e.preventDefault();
        (e.shiftKey ? list[list.length - 1] : list[0])?.focus();
      }
    };
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("keydown", key); before?.focus?.(); };
  }, [open]);
  return ref;
}
