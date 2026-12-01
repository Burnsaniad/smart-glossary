import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Card } from "./card";

describe("Card", () => {
  it("renders server-compatible card content with the existing styling API", () => {
    render(
      <Card className="custom-card">
        <h2>Card title</h2>
        <p>Card content</p>
      </Card>,
    );

    const section = screen.getByText("Card title").closest("section");
    expect(section).toBeInTheDocument();
    expect(section).toHaveClass("custom-card");
    expect(screen.getByText("Card content")).toBeInTheDocument();
  });
});
