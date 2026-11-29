import { useId, type ComponentProps } from "react";

type FormFieldProps = ComponentProps<"input"> & {
  label: string;
  error?: string;
  hint?: string;
};

// Label + input + error message, wired for screen readers. Spread react-hook-form's
// register() into it: React 19 passes `ref` through as a normal prop.
export function FormField({ label, error, hint, className, ...inputProps }: FormFieldProps) {
  const id = useId();
  const messageId = `${id}-message`;
  const message = error ?? hint;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-slate-700">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={message ? messageId : undefined}
        className={`h-11 rounded-lg border bg-white px-3 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:ring-4 ${
          error
            ? "border-rose-400 focus:border-rose-500 focus:ring-rose-100"
            : "border-slate-300 focus:border-violet-500 focus:ring-violet-100"
        } ${className ?? ""}`}
        {...inputProps}
      />
      {message && (
        <p id={messageId} className={`text-sm ${error ? "text-rose-600" : "text-slate-500"}`}>
          {message}
        </p>
      )}
    </div>
  );
}
