import type { Transaction } from '@/entities/transaction';

export function TransactionList({ transactions }: { transactions: Transaction[] }) {
  if (transactions.length === 0) {
    return <p className="text-sm text-muted-foreground">No transactions yet.</p>;
  }

  return (
    <ul className="flex flex-col divide-y">
      {transactions.map((transaction) => (
        <li key={transaction.id} className="flex items-center justify-between gap-4 py-3">
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-medium">{transaction.category.name}</span>
            <span className="text-xs text-muted-foreground">
              {new Date(transaction.date).toLocaleDateString()}
              {transaction.description ? ` · ${transaction.description}` : ''}
            </span>
          </div>
          <span
            className={
              transaction.type === 'INCOME'
                ? 'text-sm font-medium text-emerald-600'
                : 'text-sm font-medium text-destructive'
            }
          >
            {transaction.type === 'INCOME' ? '+' : '-'}
            {transaction.amount}
          </span>
        </li>
      ))}
    </ul>
  );
}
