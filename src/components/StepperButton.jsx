// StepperButton — the green `− N +` pill used on menu rows, best-seller
// cards and the cart page. Minimum 0 (going to 0 removes the item).

export default function StepperButton({ qty, onChange, size = 'md', label = 'quantity' }) {
  const btn =
    size === 'sm'
      ? 'w-7 h-7 text-base'
      : 'w-9 h-9 text-lg';
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex items-center gap-1 bg-mint text-primary rounded-full p-1 select-none"
    >
      <button
        type="button"
        aria-label="Decrease quantity"
        onClick={() => onChange(qty - 1)}
        className={`${btn} rounded-full grid place-items-center font-bold hover:bg-white/70 transition-colors`}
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
        className={`${btn} rounded-full grid place-items-center font-bold hover:bg-white/70 transition-colors`}
      >
        +
      </button>
    </div>
  );
}
