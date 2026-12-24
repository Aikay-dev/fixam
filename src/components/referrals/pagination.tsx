import Link from "next/link";

export function ReferralPagination({
  path,
  page,
  pages,
  status,
}: {
  path: string;
  page: number;
  pages: number;
  status?: string;
}) {
  function href(next: number) {
    const query = new URLSearchParams({ page: String(next) });
    if (status) query.set("status", status);
    return `${path}?${query}`;
  }
  return (
    <nav
      aria-label="Referral pages"
      className="flex flex-wrap items-center justify-between gap-3 text-sm"
    >
      <span className="text-muted-foreground">
        Page {page} of {pages}
      </span>
      <div className="flex gap-4">
        {page > 1 ? (
          <Link className="underline underline-offset-4" href={href(page - 1)}>
            Previous
          </Link>
        ) : null}
        {page < pages ? (
          <Link className="underline underline-offset-4" href={href(page + 1)}>
            Next
          </Link>
        ) : null}
      </div>
    </nav>
  );
}
