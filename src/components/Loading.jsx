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
    <div className="flex flex-col items-center text-center py-14 px-6 bg-white rounded-[40px] shadow-card mt-6">
      <div className="w-[100px] h-[100px] rounded-full bg-mint text-primary grid place-items-center mb-5">{icon}</div>
      <h2 className="font-display font-extrabold text-[28px] text-ink">{title}</h2>
      {subtitle && <p className="text-muted text-[20px] mt-1.5">{subtitle}</p>}
      {action && <div className="mt-7">{action}</div>}
    </div>
  );
}
