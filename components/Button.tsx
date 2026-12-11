"use client";

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import clsx from "clsx";
import { Loader2 } from "lucide-react";

type Variant = "primary" | "secondary" | "navy" | "ghost" | "danger";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: "sm" | "md";
  loading?: boolean;
  fullWidth?: boolean;
  icon?: ReactNode;
}

const variants: Record<Variant, string> = {
  primary: "bg-emerald text-white hover:bg-emerald-dark shadow-sm",
  secondary: "border border-slate-200 bg-white text-ink hover:bg-slate-50",
  navy: "bg-navy text-white hover:bg-navy-light shadow-sm",
  ghost: "text-ink-secondary hover:bg-slate-100 hover:text-ink",
  danger: "bg-danger text-white hover:brightness-95",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant = "primary",
      size = "md",
      loading = false,
      fullWidth = false,
      icon,
      className,
      children,
      disabled,
      ...props
    },
    ref,
  ) {
    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={clsx(
          "nv-btn",
          size === "sm" ? "min-h-[36px] px-3 text-xs" : "min-h-[44px] px-5 text-sm",
          variants[variant],
          fullWidth && "w-full",
          className,
        )}
        {...props}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          icon
        )}
        {children}
      </button>
    );
  },
);
