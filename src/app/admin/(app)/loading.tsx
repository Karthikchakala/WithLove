export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="loading-page">
      <div className="h-10 w-56 max-w-full rounded-lg bg-line/70" />
      <div className="mt-7 h-28 rounded-2xl bg-line/50" />
      <div className="mt-4 h-52 rounded-2xl bg-line/40" />
    </div>
  );
}
