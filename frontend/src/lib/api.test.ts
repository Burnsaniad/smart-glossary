import { afterEach, describe, expect, it, vi } from "vitest";
import { apiRequest, ApiRequestError } from "./api";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("apiRequest", () => {
  it("returns data from the standard success envelope", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(
            JSON.stringify({ success: true, data: { id: "order-1" } }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        ),
    );

    await expect(
      apiRequest<{ id: string }>("/orders/order-1"),
    ).resolves.toEqual({ id: "order-1" });
  });

  it("preserves API errors and status for callers", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(
            JSON.stringify({
              success: false,
              error: { code: "CONFLICT", message: "Order changed" },
            }),
            { status: 409, headers: { "Content-Type": "application/json" } },
          ),
        ),
    );

    await expect(apiRequest("/orders/order-1")).rejects.toMatchObject({
      message: "Order changed",
      status: 409,
      code: "CONFLICT",
    });
  });

  it("reports non-JSON and network failures explicitly", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(new Response("not-json", { status: 200 }))
        .mockRejectedValueOnce(new Error("offline")),
    );

    await expect(apiRequest("/health")).rejects.toBeInstanceOf(ApiRequestError);
    await expect(apiRequest("/health")).rejects.toMatchObject({
      message: "offline",
      status: 0,
    });
  });

  it("leaves multipart content type unset so the browser adds its boundary", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ success: true, data: {} }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const body = new FormData();
    body.append("name", "Apples");

    await apiRequest("/shops/shop-1/products", { method: "POST", body });

    const [, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(new Headers(options.headers).has("Content-Type")).toBe(false);
    expect(options.body).toBe(body);
  });
});
