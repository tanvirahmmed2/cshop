import Minibar from '@/components/home/bars/Minibar';

export const metadata = {
  title: 'Categories',
  description: 'Browse all product categories available at Monihari.',
};

export default function CategoryLayout({ children }) {
  return (
    <div className="relative w-full flex-1 min-h-[calc(100vh-3.5rem)] flex flex-col">
      <div className="hidden md:block">
        <Minibar />
      </div>
      <div className="w-full flex-1 md:pl-64">{children}</div>
    </div>
  );
}
