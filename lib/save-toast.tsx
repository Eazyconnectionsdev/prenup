"use client";

import { CheckCircle2 } from "lucide-react";
import { toast } from "react-toastify";

export type SavedToastOptions = {
  title: string;
  description?: string | null;
  duration?: number;
  onClose?: () => void;
};

export const SAVE_TOAST_DURATION = 3000;


export function showSavedToast({
  title,
  description = "Moving to the next section...",
  duration = SAVE_TOAST_DURATION,
  onClose,
}: SavedToastOptions) {
  return toast.success(
    <div className="save-toast-content">
      <p className="save-toast-heading">
        <CheckCircle2 className="save-toast-icon" aria-hidden="true" />
        <span>{title}</span>
      </p>
      {description ? (
        <p className="save-toast-description">{description}</p>
      ) : null}
    </div>,
    {
      autoClose: duration,
      className: "save-toast",
      progressClassName: "save-toast-progress",
      icon: false,
      closeButton: false,
      pauseOnHover: true,
      pauseOnFocusLoss: false,
      onClose,
    },
  );
}
