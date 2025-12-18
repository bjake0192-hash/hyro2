interface SeparatorProps {
  orientation?: "horizontal" | "vertical";
  className?: string;
}

export function Separator({
  orientation = "horizontal",
  className,
}: SeparatorProps) {
  return (
    <div
      className={
        orientation === "horizontal"
          ? `h-px w-full bg-neutral-200 ${className}`
          : `w-px h-full bg-neutral-200 ${className}`
      }
    />
  );
}
