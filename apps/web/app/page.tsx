const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api';

type Expense = {
  id: string;
  title: string;
  amount: string;
  category: string;
  spentAt: string;
};

async function getExpenses(): Promise<Expense[]> {
  try {
    const res = await fetch(`${API_URL}/expenses`, { cache: 'no-store' });
    if (!res.ok) return [];
    return (await res.json()) as Expense[];
  } catch {
    return [];
  }
}

export default async function Home() {
  const expenses = await getExpenses();

  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="text-3xl font-bold tracking-tight">Expense Tracker</h1>
      <p className="mt-2 text-sm opacity-70">
        Monorepo scaffold — Next.js + Nest.js + Prisma + PostgreSQL
      </p>

      <section className="mt-10">
        <h2 className="text-lg font-semibold">Expenses</h2>
        {expenses.length === 0 ? (
          <p className="mt-4 rounded-lg border border-dashed p-6 text-sm opacity-70">
            No expenses yet. Once the API and database are up, records will appear here.
          </p>
        ) : (
          <ul className="mt-4 divide-y rounded-lg border">
            {expenses.map((expense) => (
              <li key={expense.id} className="flex items-center justify-between px-4 py-3">
                <div>
                  <p className="font-medium">{expense.title}</p>
                  <p className="text-xs opacity-60">{expense.category}</p>
                </div>
                <span className="font-mono text-sm">{expense.amount}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
