// StepperButton — quantity pill. variant 'green' (menu rows: solid primary,
// white text) or 'beige' (cart page). Minimum 0 (0 removes the item).

export default function StepperButton({ qty, onChange, size = 'md', label = 'quantity', variant = 'green' }) {
  const btn = size === 'sm' ? 'w-8 h-8 text-base' : 'w-9 h-10 text-lg';
  const shell =
    variant === 'beige'
      ? 'bg-beige text-primary border border-hairline rounded-[14px]'
      : 'bg-primary text-white rounded-full';
  return (
    <div role="group" aria-label={label} className={`inline-flex items-center gap-1 p-1 select-none ${shell}`}>
      <button
        type="button"
        aria-label="Decrease quantity"
        onClick={() => onChange(qty - 1)}
        className={`${btn} rounded-full grid place-items-center font-bold hover:bg-white/25 transition-colors`}
      >
        −
      </button>
      <span className="min-w-[1.6rem] text-center font-extrabold text-sm tabular-nums" aria-live="polite">
        {qty}
      </span>
      <button
        type="button"
        aria-label="Increase quantity"
        onClick={() => onChange(qty + 1)}
        className={`${btn} rounded-full grid place-items-center font-bold hover:bg-white/25 transition-colors`}
      >
        +
      </button>
    </div>
  );
}
