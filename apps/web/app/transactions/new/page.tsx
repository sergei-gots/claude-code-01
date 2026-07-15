import { NewTransactionPage } from '@/widgets/transactions';
import { Sidebar } from '@/widgets/sidebar';

export default function NewTransaction() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-10 md:flex-row">
      <Sidebar />
      <NewTransactionPage />
    </div>
  );
}
