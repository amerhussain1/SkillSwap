import { fetchAdminRequests } from "@/lib/admin";
import { displayName, formatDateTime, parsePage } from "@/lib/format";
import { requireAdmin } from "@/lib/supabase-server";
import Pagination from "@/components/Pagination";
import { EmptyState, ErrorCard, StatusBadge } from "@/components/ui";

const PAGE_SIZE = 25;
const STATUSES = ["", "pending", "accepted", "rejected", "cancelled"];

export default async function RequestsPage({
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
    result = await fetchAdminRequests(supabase, {
      status: status || undefined,
      page,
      pageSize: PAGE_SIZE,
    });
  } catch (err) {
    return (
      <ErrorCard
        title="Could not load connection requests"
        message={
          err instanceof Error
            ? err.message
            : "An unknown error occurred while loading requests."
        }
      />
    );
  }

  const baseQuery = status ? `status=${encodeURIComponent(status)}` : "";

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Connection requests</h1>
          <p>Who asked to connect with whom, and what happened.</p>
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
              {s === "" ? "All statuses" : s}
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
            status
              ? `No ${status} requests.`
              : "No connection requests yet."
          }
        />
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Requester</th>
                  <th>Recipient</th>
                  <th>Message</th>
                  <th>Status</th>
                  <th>Sent</th>
                  <th>Responded</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      {displayName(r.requester_name, r.requester_username)}
                      {r.requester_username ? (
                        <div className="sub">@{r.requester_username}</div>
                      ) : null}
                    </td>
                    <td>
                      {displayName(r.recipient_name, r.recipient_username)}
                      {r.recipient_username ? (
                        <div className="sub">@{r.recipient_username}</div>
                      ) : null}
                    </td>
                    <td>{r.message ?? "—"}</td>
                    <td>
                      <StatusBadge status={r.status} />
                    </td>
                    <td>{formatDateTime(r.created_at)}</td>
                    <td>{formatDateTime(r.responded_at)}</td>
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
