import React from "react";

interface SurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  tone?: "ivory" | "stone" | "champagne";
}

export function BrandSurface({
  tone = "ivory",
  className = "",
  children,
  ...props
}: SurfaceProps) {
  const bg =
    tone === "stone"
      ? "bg-[#EFEAE0]"
      : tone === "champagne"
      ? "bg-[#E6DFD1]"
      : "bg-[#F7F4EE]";

  return (
    <div
      className={`${bg} border border-[#D6CEC0] rounded-[4px] ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "bronze" | "ghost";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}

export function BrandButton({
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  className = "",
  children,
  ...props
}: ButtonProps) {
  const base =
    "inline-flex items-center justify-center font-sans font-medium tracking-[0.04em] rounded-[4px] border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14213D] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer";

  const variants = {
    primary:
      "bg-[#14213D] text-[#F7F4EE] border-[#14213D] hover:bg-[#1C2D52]",
    secondary:
      "bg-[#EFEAE0] text-[#1E1D1B] border-[#D6CEC0] hover:bg-[#E6DFD1]",
    bronze:
      "bg-[#7D623D] text-[#F7F4EE] border-[#7D623D] hover:bg-[#695132]",
    ghost:
      "bg-transparent text-[#1E1D1B] border-transparent hover:border-[#D6CEC0] hover:bg-[#EFEAE0]",
  };

  const sizes = {
    sm: "px-3 py-1.5 text-xs",
    md: "px-4 py-2 text-xs uppercase tracking-[0.08em]",
    lg: "px-6 py-3 text-xs uppercase tracking-[0.1em]",
  };

  return (
    <button
      disabled={disabled || loading}
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {loading ? "Processing..." : children}
    </button>
  );
}

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export function BrandInput({
  label,
  error,
  id,
  className = "",
  ...props
}: InputProps) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label
          htmlFor={id}
          className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#5C574F]"
        >
          {label}
        </label>
      )}
      <input
        id={id}
        className={`w-full px-3 py-2 bg-[#F7F4EE] border border-[#D6CEC0] rounded-[4px] text-sm text-[#1E1D1B] placeholder:text-[#5C574F]/60 focus:outline-none focus:border-[#14213D] ah-tabular ${className}`}
        {...props}
      />
      {error && <span className="text-xs text-[#8C3B2B]">{error}</span>}
    </div>
  );
}

interface BadgeProps {
  status?: "available" | "cleaning" | "maintenance" | "neutral" | "bronze";
  children: React.ReactNode;
  className?: string;
}

export function BrandBadge({
  status = "neutral",
  children,
  className = "",
}: BadgeProps) {
  const styles = {
    available: "bg-[#3F5E4D]/10 text-[#3F5E4D] border-[#3F5E4D]/30",
    cleaning: "bg-[#9A6B2F]/10 text-[#9A6B2F] border-[#9A6B2F]/30",
    maintenance: "bg-[#8C3B2B]/10 text-[#8C3B2B] border-[#8C3B2B]/30",
    bronze: "bg-[#9A7B4F]/10 text-[#9A7B4F] border-[#9A7B4F]/30",
    neutral: "bg-[#EFEAE0] text-[#5C574F] border-[#D6CEC0]",
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-[0.08em] border rounded-[2px] ${styles[status]} ${className}`}
    >
      {children}
    </span>
  );
}

interface AlertProps {
  tone?: "info" | "success" | "warning" | "error";
  title?: string;
  children: React.ReactNode;
  className?: string;
}

export function BrandAlert({
  tone = "info",
  title,
  children,
  className = "",
}: AlertProps) {
  const styles = {
    info: "bg-[#EFEAE0] border-[#D6CEC0] text-[#1E1D1B]",
    success: "bg-[#3F5E4D]/10 border-[#3F5E4D]/35 text-[#1E1D1B]",
    warning: "bg-[#9A6B2F]/10 border-[#9A6B2F]/35 text-[#1E1D1B]",
    error: "bg-[#8C3B2B]/10 border-[#8C3B2B]/35 text-[#8C3B2B]",
  };

  return (
    <div
      role="status"
      className={`px-4 py-3 border rounded-[4px] text-sm ${styles[tone]} ${className}`}
    >
      {title && (
        <p className="text-xs font-medium uppercase tracking-[0.1em] mb-1">
          {title}
        </p>
      )}
      <div>{children}</div>
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function BrandEmptyState({
  title,
  description,
  action,
  className = "",
}: EmptyStateProps) {
  return (
    <div
      className={`bg-[#EFEAE0] border border-[#D6CEC0] rounded-[4px] px-6 py-12 text-center space-y-2 ${className}`}
    >
      <p className="font-serif text-lg text-[#1E1D1B]">{title}</p>
      {description && (
        <p className="text-xs text-[#5C574F] max-w-md mx-auto">{description}</p>
      )}
      {action && <div className="pt-3">{action}</div>}
    </div>
  );
}
