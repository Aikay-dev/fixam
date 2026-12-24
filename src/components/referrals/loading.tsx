export function ReferralLoading() {
  return (
    <div
      className="mx-auto grid max-w-5xl animate-pulse gap-6"
      role="status"
      aria-label="Loading referrals"
    >
      <div className="grid gap-3">
        <div className="h-7 w-48 rounded bg-muted" />
        <div className="h-4 w-64 max-w-full rounded bg-muted" />
      </div>
      <div className="grid gap-6 rounded-xl border p-6 sm:grid-cols-2">
        {[0, 1].map((item) => (
          <div key={item} className="grid gap-3">
            <div className="h-4 w-32 rounded bg-muted" />
            <div className="h-9 w-40 rounded bg-muted" />
            <div className="h-3 w-full rounded bg-muted" />
          </div>
        ))}
      </div>
      {[0, 1, 2].map((item) => (
        <div key={item} className="h-36 rounded-xl border bg-muted/40" />
      ))}
      <span className="sr-only">Loading referral history</span>
    </div>
  );
}
