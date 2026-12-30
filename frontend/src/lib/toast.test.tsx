import { act, cleanup, render, screen } from "@testing-library/react";
import { Providers } from "@/components/providers";
import { afterEach, describe, expect, it } from "vitest";
import { toast, ToastContainer } from "react-toastify";
import { ApiRequestError } from "@/lib/api";
import { notify } from "@/lib/toast";

describe("central toast notifications", () => {
  afterEach(() => {
    cleanup();
    toast.dismiss();
  });

  it("shows a single toast through the root application provider", async () => {
    render(
      <Providers>
        <p>Application content</p>
      </Providers>,
    );

    act(() => notify.success("Root toast."));

    expect(await screen.findAllByText("Root toast.")).toHaveLength(1);
  });

  it("displays success, info, warning, and error notifications", async () => {
    render(<ToastContainer autoClose={false} />);

    act(() => {
      notify.success("Saved.");
      notify.info("Information.");
      notify.warning("Please review this.");
      notify.error(new ApiRequestError("Request was rejected.", 422), "Failed.");
    });

    expect(await screen.findByText("Saved.")).toBeVisible();
    expect(screen.getByText("Information.")).toBeVisible();
    expect(screen.getByText("Please review this.")).toBeVisible();
    expect(screen.getByText("Request was rejected.")).toBeVisible();
  });

  it("uses a friendly fallback for unexpected errors", async () => {
    render(<ToastContainer autoClose={false} />);

    act(() => {
      notify.error(new Error("sensitive internal details"), "Could not save.");
    });

    expect(await screen.findByText("Could not save.")).toBeVisible();
    expect(screen.queryByText("sensitive internal details")).not.toBeInTheDocument();
  });

  it("updates loading feedback when a long-running operation finishes", async () => {
    render(<ToastContainer autoClose={false} />);

    act(() => {
      toast.loading("Saving...", { toastId: "loading-test" });
    });
    expect(await screen.findByText("Saving...")).toBeVisible();

    act(() => notify.update("loading-test", "Saved.", "success"));
    expect(await screen.findByText("Saved.")).toBeVisible();
    expect(screen.queryByText("Saving...")).not.toBeInTheDocument();
  });

  it("does not display internal server error messages", async () => {
    render(<ToastContainer autoClose={false} />);

    act(() => {
      notify.error(
        new ApiRequestError("Prisma connection string: secret", 500),
        "The request failed. Please try again.",
      );
    });

    expect(
      await screen.findByText("The request failed. Please try again."),
    ).toBeVisible();
    expect(screen.queryByText(/Prisma connection string/)).not.toBeInTheDocument();
  });
});
