import Link from 'next/link';

export function NavMenu() {
  return (
    <nav className="flex flex-col gap-1">
      <Link href="/dashboard" className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted">
        Dashboard
      </Link>
      <Link
        href="/transactions"
        className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted"
      >
        Transactions
      </Link>
      <Link href="/categories" className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted">
        Categories
      </Link>
      <Link href="/profile" className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted">
        Profile
      </Link>
    </nav>
  );
}
