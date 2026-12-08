import Link from "next/link";

interface PaginationProps {
  page: number;
  total: number;
  pageSize: number;
  /** Base query string (without page) to preserve, e.g. "search=ali&status=pending". */
  baseQuery?: string;
}

/** Simple prev/next pagination driven by the `page` URL query param. */
export default function Pagination({
  page,
  total,
  pageSize,
  baseQuery = "",
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const hrefFor = (p: number) => {
    const params = new URLSearchParams(baseQuery);
    params.set("page", String(p));
    return `?${params.toString()}`;
  };

  return (
    <div className="pagination">
      <span>
        Page {page} of {totalPages} · {total} total
      </span>
      <span className="pagination-links">
        {page > 1 ? (
          <Link href={hrefFor(page - 1)}>← Previous</Link>
        ) : (
          <span className="pagination-disabled">← Previous</span>
        )}
        {page < totalPages ? (
          <Link href={hrefFor(page + 1)}>Next →</Link>
        ) : (
          <span className="pagination-disabled">Next →</span>
        )}
      </span>
    </div>
  );
}
