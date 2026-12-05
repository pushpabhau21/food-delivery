// VegMark — the small green square with a dot that marks pure-veg items.

export default function VegMark({ size = 14, className = '' }) {
  return (
    <span
      role="img"
      aria-label="Pure vegetarian"
      className={`inline-grid place-items-center border-2 border-primary rounded-[3px] bg-white shrink-0 ${className}`}
      style={{ width: size, height: size }}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-primary" />
    </span>
  );
}
