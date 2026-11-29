import type { ComponentProps } from "react";

type SubmitButtonProps = ComponentProps<"button"> & {
  pending?: boolean;
  pendingText?: string;
};

export function SubmitButton({
  pending = false,
  pendingText = "Please wait…",
  children,
  className,
  disabled,
  ...props
}: SubmitButtonProps) {
  return (
    <button
      type="submit"
      disabled={pending || disabled}
      aria-busy={pending || undefined}
      className={`inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 font-semibold text-white transition hover:bg-violet-700 focus-visible:ring-4 focus-visible:ring-violet-200 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${className ?? ""}`}
      {...props}
    >
      {pending && (
        <span
          aria-hidden
          className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
        />
      )}
      {pending ? pendingText : children}
    </button>
  );
}
