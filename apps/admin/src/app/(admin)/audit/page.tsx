import { fetchAdminAudit } from "@/lib/admin";
import { displayName, formatDateTime, parsePage } from "@/lib/format";
import { requireAdmin } from "@/lib/supabase-server";
import Pagination from "@/components/Pagination";
import { EmptyState, ErrorCard } from "@/components/ui";

const PAGE_SIZE = 50;

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const params = await searchParams;
  const page = parsePage(params.page);

  let result;
  try {
    const { supabase } = await requireAdmin();
    result = await fetchAdminAudit(supabase, { page, pageSize: PAGE_SIZE });
  } catch (err) {
    return (
      <ErrorCard
        title="Could not load the audit log"
        message={
          err instanceof Error
            ? err.message
            : "An unknown error occurred while loading the audit log."
        }
      />
    );
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Audit log</h1>
          <p>
            Sensitive admin actions, newest first. Entries are written by
            the database (for example when an admin activates or
            deactivates a user).
          </p>
        </div>
      </div>

      {result.rows.length === 0 ? (
        <EmptyState message="No admin actions recorded yet." />
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>When</th>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Target</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((row) => (
                  <tr key={row.id}>
                    <td>{formatDateTime(row.created_at)}</td>
                    <td>
                      {displayName(row.actor_name, row.actor_username)}
                    </td>
                    <td>
                      <code>{row.action}</code>
                    </td>
                    <td>
                      {row.target_type ?? "—"}
                      {row.target_id ? (
                        <div className="sub">
                          <code>{row.target_id}</code>
                        </div>
                      ) : null}
                    </td>
                    <td>
                      {row.metadata ? (
                        <code className="small">
                          {JSON.stringify(row.metadata)}
                        </code>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} total={result.total} pageSize={PAGE_SIZE} />
        </div>
      )}
    </>
  );
}
