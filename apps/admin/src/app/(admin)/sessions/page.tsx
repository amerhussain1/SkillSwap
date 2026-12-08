import { fetchAdminSessions } from "@/lib/admin";
import { displayName, formatDateTime, parsePage } from "@/lib/format";
import { requireAdmin } from "@/lib/supabase-server";
import Pagination from "@/components/Pagination";
import { EmptyState, ErrorCard, StatusBadge } from "@/components/ui";

const PAGE_SIZE = 25;
const STATUSES = ["", "in_progress", "completed"];

export default async function SessionsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  const params = await searchParams;
  const status = (params.status ?? "").trim();
  const page = parsePage(params.page);

  let result;
  try {
    const { supabase } = await requireAdmin();
    result = await fetchAdminSessions(supabase, {
      status: status || undefined,
      page,
      pageSize: PAGE_SIZE,
    });
  } catch (err) {
    return (
      <ErrorCard
        title="Could not load learning sessions"
        message={
          err instanceof Error
            ? err.message
            : "An unknown error occurred while loading sessions."
        }
      />
    );
  }

  const baseQuery = status ? `status=${encodeURIComponent(status)}` : "";

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Learning sessions</h1>
          <p>
            Exchanges created from accepted connections. A session is
            completed only after both participants confirm.
          </p>
        </div>
      </div>

      <form method="get" className="form-row">
        <label htmlFor="status-filter" className="small muted">
          Status
        </label>
        <select
          id="status-filter"
          name="status"
          defaultValue={status}
          style={{ maxWidth: 200 }}
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s === "" ? "All statuses" : s.replace("_", " ")}
            </option>
          ))}
        </select>
        <button type="submit" className="btn btn-primary">
          Filter
        </button>
      </form>

      {result.rows.length === 0 ? (
        <EmptyState
          message={
            status ? `No ${status.replace("_", " ")} sessions.` : "No sessions yet."
          }
        />
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Participants</th>
                  <th>Status</th>
                  <th>Confirmations</th>
                  <th>Created</th>
                  <th>Last updated</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((s) => (
                  <tr key={s.id}>
                    <td>
                      {displayName(s.requester_name, s.requester_username)} ↔{" "}
                      {displayName(s.recipient_name, s.recipient_username)}
                    </td>
                    <td>
                      <StatusBadge status={s.status} />
                    </td>
                    <td>
                      <div>
                        Requester:{" "}
                        {s.requester_confirmed_at
                          ? formatDateTime(s.requester_confirmed_at)
                          : "not confirmed"}
                      </div>
                      <div>
                        Recipient:{" "}
                        {s.recipient_confirmed_at
                          ? formatDateTime(s.recipient_confirmed_at)
                          : "not confirmed"}
                      </div>
                    </td>
                    <td>{formatDateTime(s.created_at)}</td>
                    <td>{formatDateTime(s.updated_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={page}
            total={result.total}
            pageSize={PAGE_SIZE}
            baseQuery={baseQuery}
          />
        </div>
      )}
    </>
  );
}
