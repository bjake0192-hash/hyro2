interface AvatarProps {
  src?: string;
  alt?: string;
  size?: number;
  className?: string;
}

export function Avatar({ src, alt, size = 40, className }: AvatarProps) {
  return (
    <img
      src={src || "/placeholder-user.png"}
      alt={alt || "User"}
      style={{ width: size, height: size }}
      className={`rounded-full object-cover border border-neutral-200 ${className}`}
    />
  );
}
