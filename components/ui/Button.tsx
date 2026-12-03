"use client";

import { forwardRef } from "react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "success" | "warning" | "danger";
type ButtonSize = "sm" | "md" | "lg";

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "wd-btn-primary font-semibold focus-visible:ring-ocean-500 disabled:opacity-50",
  secondary:
    "border-[1.5px] border-gray-600 bg-gray-800/90 text-gray-100 hover:border-gray-500 hover:bg-gray-700 focus-visible:ring-gray-400 disabled:opacity-50 disabled:hover:bg-gray-800/90",
  ghost:
    "bg-transparent text-gray-300 hover:bg-gray-700/50 hover:text-white focus-visible:ring-gray-400",
  success:
    "border-[1.5px] border-emerald-400 bg-[#0d3a24] text-emerald-300 hover:bg-[#11492e] focus-visible:ring-emerald-400 disabled:opacity-50",
  warning:
    "bg-amber-600/80 text-white hover:bg-amber-600 focus-visible:ring-amber-500",
  danger:
    "bg-red-700 text-white hover:bg-red-600 focus-visible:ring-red-500 disabled:opacity-50 disabled:hover:bg-red-700",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "min-h-[2.5rem] px-3 py-1.5 text-sm",
  md: "min-h-[2.75rem] px-4 py-2 text-sm",
  lg: "min-h-[3rem] px-5 py-3 text-base",
};

const animationClasses =
  "transition-transform duration-150 ease-in-out hover:scale-[1.02] active:scale-[0.98] disabled:transform-none";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: React.ReactNode;
  noAnimation?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = "primary",
      size = "md",
      children,
      className = "",
      noAnimation,
      disabled,
      ...props
    },
    ref
  ) => {
    const baseClasses =
      "wd-btn rounded-xl font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-gray-900";
    const animClasses = noAnimation || disabled ? "" : animationClasses;
    const allClasses = `${baseClasses} wd-btn-${variant} ${variantClasses[variant]} ${sizeClasses[size]} ${animClasses} ${className}`;

    return (
      <button
        ref={ref}
        className={allClasses}
        disabled={disabled}
        {...props}
      >
        {children}
      </button>
    );
  }
);

Button.displayName = "Button";
