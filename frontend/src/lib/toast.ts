"use client";

import { toast, type Id, type TypeOptions } from "react-toastify";

const successAutoClose = 3000;
const errorAutoClose = 5000;

export function getFriendlyErrorMessage(error: unknown, fallback: string): string {
  if (
    !(error instanceof Error) ||
    error.name !== "ApiRequestError" ||
    !("status" in error) ||
    typeof error.status !== "number"
  ) {
    return fallback;
  }
  if (error.status === 0 || error.status >= 500) return fallback;

  const message = error.message.replace(/[\u0000-\u001f]/g, " ").trim();
  return message.length > 0 && message.length <= 180 ? message : fallback;
}

export const notify = {
  success(message: string) {
    toast.success(message, { autoClose: successAutoClose });
  },
  error(error: unknown, fallback: string) {
    toast.error(getFriendlyErrorMessage(error, fallback), {
      autoClose: errorAutoClose,
    });
  },
  info(message: string) {
    toast.info(message, { autoClose: successAutoClose });
  },
  warning(message: string) {
    toast.warning(message, { autoClose: errorAutoClose });
  },
  loading(message: string): Id {
    return toast.loading(message);
  },
  update(
    id: Id,
    message: string,
    type: Exclude<TypeOptions, "default">,
  ) {
    toast.update(id, {
      render: message,
      type,
      isLoading: false,
      autoClose: type === "error" || type === "warning"
        ? errorAutoClose
        : successAutoClose,
      closeButton: true,
      closeOnClick: true,
      pauseOnHover: true,
    });
  },
};
