// Spinner + EmptyState — shared loading and empty screens.

export function Spinner({ label = 'Loading…' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3" role="status">
      <span className="w-9 h-9 rounded-full border-4 border-mint border-t-primary animate-spin" />
      <span className="text-sm font-semibold text-muted">{label}</span>
    </div>
  );
}

export function EmptyState({ icon, title, subtitle, action }) {
  return (
    <div className="flex flex-col items-center text-center py-14 px-6">
      <div className="w-20 h-20 rounded-full bg-mint text-primary grid place-items-center mb-4">{icon}</div>
      <h2 className="font-display font-extrabold text-xl text-ink">{title}</h2>
      {subtitle && <p className="text-muted text-sm mt-1">{subtitle}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
