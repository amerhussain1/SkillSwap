export function StatusBadge({ status }: { status: string }) {
  const normalized = status.toLowerCase().replace(/_/g, "-");
  return <span className={`badge badge-${normalized}`}>{status}</span>;
}

export function ErrorCard({
  title,
  message,
}: {
  title: string;
  message: string;
}) {
  return (
    <div className="card error-card" role="alert">
      <h2>{title}</h2>
      <p>{message}</p>
    </div>
  );
}

export function EmptyState({ message }: { message: string }) {
  return <p className="empty-state">{message}</p>;
}
