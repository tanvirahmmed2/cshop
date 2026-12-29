import Minibar from '@/components/home/bars/Minibar';

export const metadata = {
  title: 'Categories',
  description: 'Browse all product categories available at Monihari.',
};

export default function CategoryLayout({ children }) {
  return (
    <div className="relative w-full">
      <div className="hidden md:block">
        <Minibar />
      </div>
      <div className="w-full md:pl-64">{children}</div>
    </div>
  );
}
