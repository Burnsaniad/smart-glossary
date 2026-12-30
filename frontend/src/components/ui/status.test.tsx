import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ErrorState, LoadingState } from "./status";

describe("status components", () => {
  it("provides an accessible skeleton loading state", () => {
    render(<LoadingState label="Loading shops" />);
    expect(screen.getByRole("status")).toHaveAttribute("aria-label", "Loading shops");
  });
  it("announces errors with an alert", () => {
    render(<ErrorState message="Could not load data" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Could not load data");
  });
});
