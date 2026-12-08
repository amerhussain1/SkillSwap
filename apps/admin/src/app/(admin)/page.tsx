import { fetchAdminStats } from "@/lib/admin";
import { formatDateTime, formatRating } from "@/lib/format";
import { requireAdmin } from "@/lib/supabase-server";
import { ErrorCard } from "@/components/ui";

export default async function DashboardPage() {
  let stats;
  try {
    const { supabase } = await requireAdmin();
    stats = await fetchAdminStats(supabase);
  } catch (err) {
    return (
      <ErrorCard
        title="Could not load overview statistics"
        message={
          err instanceof Error
            ? err.message
            : "An unknown error occurred while loading statistics."
        }
      />
    );
  }

  const cards = [
    { label: "Total users", value: String(stats.total_users) },
    {
      label: "Active users",
      value: String(stats.active_users),
      sub: `${stats.onboarded_users} onboarded`,
    },
    {
      label: "Pending requests",
      value: String(stats.pending_requests),
      sub: `${stats.requests_today} today`,
    },
    {
      label: "Accepted connections",
      value: String(stats.accepted_connections),
    },
    {
      label: "Completed sessions",
      value: String(stats.completed_sessions),
      sub: `${stats.completions_today} completed today`,
    },
    { label: "Reviews", value: String(stats.reviews_count) },
    {
      label: "Average rating",
      value: formatRating(stats.average_rating),
      sub: `across ${stats.reviews_count} reviews`,
    },
  ];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Overview</h1>
          <p>Platform activity at a glance. Figures update on every visit.</p>
        </div>
        <span className="small muted">
          Generated {formatDateTime(stats.generated_at)}
        </span>
      </div>
      <div className="stats-grid">
        {cards.map((card) => (
          <div key={card.label} className="stat-card">
            <div className="label">{card.label}</div>
            <div className="value">{card.value}</div>
            {card.sub ? <div className="sub">{card.sub}</div> : null}
          </div>
        ))}
      </div>
      <div className="card">
        <h2>What you can do here</h2>
        <p>
          <strong>Users</strong> — search members, view safe profile
          information and activate or deactivate accounts (every change is
          written to the audit log).
        </p>
        <p>
          <strong>Requests / Sessions / Reviews</strong> — follow connection
          requests, learning exchanges and ratings across the platform.
        </p>
        <p>
          <strong>Audit log</strong> — every admin action, with who did it
          and when.
        </p>
        <p className="muted small">
          Private contact details (phone numbers) are never shown in this
          dashboard — the admin RPCs do not return them.
        </p>
      </div>
    </>
  );
}
