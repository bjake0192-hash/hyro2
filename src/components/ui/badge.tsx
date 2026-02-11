import { cn } from "@/lib/utils";

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "success" | "warning" | "danger" | "outline";
}

export function Badge({
  className,
  variant = "default",
  ...props
}: BadgeProps) {
  const variants: Record<string, string> = {
    default: "bg-neutral-900 text-white",
    success: "bg-green-600 text-white",
    warning: "bg-yellow-500 text-white",
    danger: "bg-red-600 text-white",
    outline: "border border-neutral-400 text-neutral-900",
  };

  return (
    <span
      className={cn(
        "px-2 py-1 rounded-md text-xs font-medium",
        variants[variant],
        className
      )}
      {...props}
    />
  );
}
