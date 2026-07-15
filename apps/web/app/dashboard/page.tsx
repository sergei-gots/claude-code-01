import { Dashboard } from '@/widgets/dashboard';
import { Sidebar } from '@/widgets/sidebar';

export default function DashboardPage() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-10 md:flex-row">
      <Sidebar />
      <Dashboard />
    </div>
  );
}
