"use client";
import { useEffect, useRef, type RefObject } from "react";

/** Keeps a closed drawer out of keyboard navigation and contains mobile focus. */
export function useMobileNavigation(
  open: boolean,
  close: () => void,
  sidebar: RefObject<HTMLElement | null>,
  background: RefObject<HTMLElement | null>,
  breakpoint = 1023,
  surfaceKey = "",
) {
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  }, [close]);
  useEffect(() => {
    const drawer = sidebar.current;
    const page = background.current;
    if (!drawer || !page) return;
    const media = window.matchMedia(`(max-width: ${breakpoint}px)`);
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement as HTMLElement | null;
    let focused = false;
    const controls = () =>
      Array.from(
        drawer.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex="0"]',
        ),
      ).filter(
        (el) => !el.closest("[hidden]") && el.getClientRects().length > 0,
      );
    const sync = () => {
      const active = media.matches && open;
      if (media.matches && !open) drawer.setAttribute("inert", "");
      else drawer.removeAttribute("inert");
      if (active) page.setAttribute("inert", "");
      else page.removeAttribute("inert");
      if (media.matches && !open) drawer.setAttribute("aria-hidden", "true");
      else drawer.removeAttribute("aria-hidden");
      if (active) {
        drawer.setAttribute("role", "dialog");
        drawer.setAttribute("aria-modal", "true");
        document.body.style.overflow = "hidden";
        if (!focused) {
          (controls()[0] ?? drawer).focus();
          focused = true;
        }
      } else {
        drawer.removeAttribute("role");
        drawer.removeAttribute("aria-modal");
        document.body.style.overflow = previousOverflow;
      }
    };
    const keydown = (event: KeyboardEvent) => {
      if (!media.matches || !open) return;
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
      }
      if (event.key === "Tab") {
        const items = controls(),
          first = items[0],
          last = items.at(-1);
        if (!first) {
          event.preventDefault();
          drawer.focus();
          return;
        }
        if (
          !drawer.contains(document.activeElement) ||
          (event.shiftKey && document.activeElement === first)
        ) {
          event.preventDefault();
          (event.shiftKey ? last : first)?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    sync();
    media.addEventListener("change", sync);
    document.addEventListener("keydown", keydown);
    return () => {
      media.removeEventListener("change", sync);
      document.removeEventListener("keydown", keydown);
      drawer.removeAttribute("inert");
      page.removeAttribute("inert");
      drawer.removeAttribute("aria-hidden");
      drawer.removeAttribute("role");
      drawer.removeAttribute("aria-modal");
      document.body.style.overflow = previousOverflow;
      if (focused && previousFocus?.isConnected) previousFocus.focus();
    };
  }, [open, sidebar, background, breakpoint, surfaceKey]);
}
