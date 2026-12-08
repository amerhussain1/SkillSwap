import { fetchAdminUsers } from "@/lib/admin";
import { displayName, formatDate, formatRating, parsePage } from "@/lib/format";
import { requireAdmin } from "@/lib/supabase-server";
import Pagination from "@/components/Pagination";
import { EmptyState, ErrorCard, StatusBadge } from "@/components/ui";
import UserStatusToggle from "@/components/UserStatusToggle";

const PAGE_SIZE = 25;

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; page?: string }>;
}) {
  const params = await searchParams;
  const search = (params.search ?? "").trim();
  const page = parsePage(params.page);

  let result;
  let userId = "";
  try {
    const admin = await requireAdmin();
    userId = admin.userId;
    result = await fetchAdminUsers(admin.supabase, {
      search: search || undefined,
      page,
      pageSize: PAGE_SIZE,
    });
  } catch (err) {
    return (
      <ErrorCard
        title="Could not load users"
        message={
          err instanceof Error
            ? err.message
            : "An unknown error occurred while loading users."
        }
      />
    );
  }

  const baseQuery = search ? `search=${encodeURIComponent(search)}` : "";

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Users</h1>
          <p>
            Safe profile information only — phone numbers are never shown
            here.
          </p>
        </div>
      </div>

      <form method="get" className="form-row" role="search">
        <input
          type="search"
          name="search"
          defaultValue={search}
          placeholder="Search by name or username"
          aria-label="Search users by name or username"
          style={{ maxWidth: 320 }}
        />
        <button type="submit" className="btn btn-primary">
          Search
        </button>
        {search ? (
          <a href="/users" className="btn btn-secondary">
            Clear
          </a>
        ) : null}
      </form>

      {result.rows.length === 0 ? (
        <EmptyState
          message={
            search
              ? `No users match “${search}”.`
              : "No users yet."
          }
        />
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>User</th>
                  <th>Language</th>
                  <th>Mode</th>
                  <th>Skills</th>
                  <th>Rating</th>
                  <th>Status</th>
                  <th>Joined</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <strong>{displayName(u.display_name, u.username)}</strong>
                      <div className="sub">
                        {u.username ? `@${u.username}` : "no username"}
                        {u.onboarded ? "" : " · not onboarded"}
                      </div>
                    </td>
                    <td>{u.preferred_language ?? "—"}</td>
                    <td>{u.learning_mode ?? "—"}</td>
                    <td>
                      {u.teach_count} teach · {u.learn_count} learn
                    </td>
                    <td>
                      {formatRating(u.average_rating)}
                      <div className="sub">
                        {u.review_count} review{u.review_count === 1 ? "" : "s"}
                      </div>
                    </td>
                    <td>
                      <StatusBadge
                        status={u.is_active ? "active" : "inactive"}
                      />
                    </td>
                    <td>{formatDate(u.created_at)}</td>
                    <td>
                      <UserStatusToggle
                        userId={u.id}
                        displayName={displayName(u.display_name, u.username)}
                        isActive={u.is_active}
                        isSelf={u.id === userId}
                      />
                    </td>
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
