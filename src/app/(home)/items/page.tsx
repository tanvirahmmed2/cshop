import { Suspense } from 'react';
import ItemsCatalog from '@/components/home/pages/Items';

export default function ItemsPage() {
  return (
    <Suspense fallback={<div className="w-full py-20 flex justify-center"><span className="loader loader-md" /></div>}>
      <ItemsCatalog />
    </Suspense>
  );
}
