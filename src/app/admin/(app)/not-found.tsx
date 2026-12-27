import Link from "next/link";

export default function NotFound() {
  return (
    <div className="panel mx-auto mt-6 max-w-lg p-6 text-center sm:p-8">
      <h1 className="font-title text-3xl">This isn&apos;t here any more</h1>
      <p className="mt-2 text-muted">It may have been deleted. People you deleted in the last 30 days can be restored from the People page.</p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <Link href="/admin" className="btn-primary">Go home</Link>
        <Link href="/admin/people" className="btn-quiet">Open People</Link>
      </div>
    </div>
  );
}
