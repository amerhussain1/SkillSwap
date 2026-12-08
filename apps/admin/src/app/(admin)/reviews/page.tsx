import { fetchAdminReviews } from "@/lib/admin";
import { displayName, formatDateTime, parsePage } from "@/lib/format";
import { requireAdmin } from "@/lib/supabase-server";
import Pagination from "@/components/Pagination";
import { EmptyState, ErrorCard } from "@/components/ui";

const PAGE_SIZE = 25;

export default async function ReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const params = await searchParams;
  const page = parsePage(params.page);

  let result;
  try {
    const { supabase } = await requireAdmin();
    result = await fetchAdminReviews(supabase, { page, pageSize: PAGE_SIZE });
  } catch (err) {
    return (
      <ErrorCard
        title="Could not load reviews"
        message={
          err instanceof Error
            ? err.message
            : "An unknown error occurred while loading reviews."
        }
      />
    );
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Reviews</h1>
          <p>Ratings left after both participants confirmed completion.</p>
        </div>
      </div>

      <div className="notice">
        Read-only moderation view. There is no flag/hide action yet: no
        moderation RPC exists in the database for reviews, and hiding a
        review would need a new migration + RPC. If moderation actions are
        needed, add them server-side first — never hide reviews from the
        browser alone.
      </div>

      {result.rows.length === 0 ? (
        <EmptyState message="No reviews yet." />
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Reviewer</th>
                  <th>Reviewee</th>
                  <th>Rating</th>
                  <th>Comment</th>
                  <th>Left on</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      {displayName(r.reviewer_name, r.reviewer_username)}
                    </td>
                    <td>
                      {displayName(r.reviewee_name, r.reviewee_username)}
                    </td>
                    <td>
                      {"★".repeat(r.rating)}
                      {"☆".repeat(5 - r.rating)} ({r.rating}/5)
                    </td>
                    <td>{r.comment ?? "—"}</td>
                    <td>{formatDateTime(r.created_at)}</td>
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
