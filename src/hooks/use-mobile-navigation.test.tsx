import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useRef, useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useMobileNavigation } from "./use-mobile-navigation";
function Harness() {
  const [open, setOpen] = useState(false);
  const sidebar = useRef<HTMLElement>(null),
    background = useRef<HTMLDivElement>(null);
  useMobileNavigation(open, () => setOpen(false), sidebar, background);
  return (
    <>
      <aside
        ref={sidebar}
        aria-label="Workspace navigation"
        data-testid="drawer"
        tabIndex={-1}
      >
        <a href="#first">First screen</a>
        <button onClick={() => setOpen(false)}>Close drawer</button>
      </aside>
      <div ref={background} data-testid="background">
        <button onClick={() => setOpen(true)}>Open drawer</button>
      </div>
    </>
  );
}
beforeEach(() => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn(
      (query) =>
        ({
          matches: true,
          media: query,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        }) as unknown as MediaQueryList,
    ),
  });
  vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue([
    {},
  ] as unknown as DOMRectList);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  document.body.style.overflow = "";
});
describe("mobile navigation accessibility", () => {
  it("keeps the closed drawer out of tab navigation", () => {
    render(<Harness />);
    expect(screen.getByTestId("drawer")).toHaveAttribute("inert");
    expect(screen.getByTestId("drawer")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByTestId("background")).not.toHaveAttribute("inert");
  });
  it("contains focus, locks scrolling and restores the opener on Escape", () => {
    render(<Harness />);
    const opener = screen.getByRole("button", { name: "Open drawer" });
    opener.focus();
    fireEvent.click(opener);
    expect(screen.getByRole("dialog")).toHaveAttribute("aria-modal", "true");
    expect(screen.getByTestId("background")).toHaveAttribute("inert");
    expect(document.body.style.overflow).toBe("hidden");
    expect(screen.getByRole("link", { name: "First screen" })).toHaveFocus();
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(screen.getByRole("button", { name: "Close drawer" })).toHaveFocus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(screen.getByRole("link", { name: "First screen" })).toHaveFocus();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(opener).toHaveFocus();
    expect(screen.getByTestId("background")).not.toHaveAttribute("inert");
    expect(document.body.style.overflow).toBe("");
  });
  it("leaves the desktop sidebar and content interactive", () => {
    vi.mocked(window.matchMedia).mockImplementation(
      (query) =>
        ({
          matches: false,
          media: query,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        }) as unknown as MediaQueryList,
    );
    render(<Harness />);
    expect(screen.getByTestId("drawer")).not.toHaveAttribute("inert");
    expect(screen.getByTestId("background")).not.toHaveAttribute("inert");
  });
});
