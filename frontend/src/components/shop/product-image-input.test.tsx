import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProductImageInput, validateProductImage } from "./product-image-input";

vi.mock("next/image", () => ({
  default: ({ alt, src }: { alt: string; src: string }) => (
    <div role="img" aria-label={alt} data-src={src} />
  ),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("product image input", () => {
  it("previews a selected image and allows removing it", async () => {
    const onFileChange = vi.fn();
    const file = new File(["image"], "apples.png", { type: "image/png" });
    const { rerender } = render(
      <ProductImageInput
        id="new-image"
        file={null}
        onFileChange={onFileChange}
      />,
    );

    fireEvent.change(screen.getByLabelText("Product image (optional)"), {
      target: { files: [file] },
    });
    expect(onFileChange).toHaveBeenCalledWith(file);

    rerender(
      <ProductImageInput
        id="new-image"
        file={file}
        onFileChange={onFileChange}
      />,
    );
    expect(
      await screen.findByRole("img", { name: "Preview of apples.png" }),
    ).toHaveAttribute(
      "data-src",
      expect.stringContaining("data:image/png;base64,"),
    );
    fireEvent.click(screen.getByRole("button", { name: "Remove image" }));
    expect(onFileChange).toHaveBeenLastCalledWith(null);
  });

  it("validates supported formats and the 2 MB limit", () => {
    expect(
      validateProductImage(
        new File(["image"], "item.webp", { type: "image/webp" }),
      ),
    ).toBeUndefined();
    expect(
      validateProductImage(
        new File(["image"], "item.gif", { type: "image/gif" }),
      ),
    ).toBe("Choose a JPEG, PNG, or WebP image.");

    const oversized = new File(
      [new Uint8Array(2 * 1024 * 1024 + 1)],
      "large.png",
      {
        type: "image/png",
      },
    );
    expect(validateProductImage(oversized)).toBe(
      "Image must be 2 MB or smaller.",
    );
  });
});
