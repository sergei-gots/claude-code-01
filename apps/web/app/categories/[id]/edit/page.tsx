import { EditCategoryPage } from '@/widgets/categories';
import { Sidebar } from '@/widgets/sidebar';

export default async function EditCategory({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-10 md:flex-row">
      <Sidebar />
      <EditCategoryPage categoryId={id} />
    </div>
  );
}
