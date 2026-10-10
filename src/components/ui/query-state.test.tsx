import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryState } from "./query-state";
import { KybernApiError } from "@/lib/errors";
afterEach(cleanup);
const error = (status: number) =>
  new KybernApiError({ status, code: "ACCESS_ERROR", message: "Unavailable" });
it("offers another sign-in when permission is denied", () => {
  render(<QueryState loading={false} error={error(403)} retry={vi.fn()} />);
  expect(
    screen.getByText("You don’t have access to this workspace."),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Sign in with another account" }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Try again" }),
  ).not.toBeInTheDocument();
});
it("offers retry for a temporary failure", () => {
  const retry = vi.fn();
  render(<QueryState loading={false} error={error(503)} retry={retry} />);
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(retry).toHaveBeenCalledOnce();
});
it("shows loading without an error alert", () => {
  render(<QueryState loading error={null} retry={vi.fn()} />);
  expect(screen.getByRole("status")).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
