import { NewCategoryPage } from '@/widgets/categories';
import { Sidebar } from '@/widgets/sidebar';

export default function NewCategory() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-10 md:flex-row">
      <Sidebar />
      <NewCategoryPage />
    </div>
  );
}
