/** Shown instantly while a page's data loads. */
export default function Loading() {
  return (
    <div className="animate-pulse space-y-5" aria-busy="true" aria-label="Loading">
      <div className="h-8 w-56 rounded-lg bg-brand-100" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-20 rounded-2xl bg-brand-50" />
        ))}
      </div>
      <div className="space-y-2 rounded-2xl border border-brand-100 bg-white p-4">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="h-10 rounded-lg bg-brand-50" />
        ))}
      </div>
    </div>
  );
}
