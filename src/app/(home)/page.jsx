'use client';

import { useEffect, useState } from 'react';
import Minibar from '@/components/home/bars/Minibar';
import Intro from '@/components/home/pages/Intro';
import Categories from '@/components/home/pages/Categories';
import FeaturedItems from '@/components/home/pages/FeaturedItems';
import Hotdeals from '@/components/home/pages/Hotdeals';
import TopSales from '@/components/home/pages/TopSales';
import Vouchers from '@/components/home/pages/Vouchers';
import Reviews from '@/components/home/pages/Reviews';
import Brands from '@/components/home/pages/Brands';

export default function HomePage() {
  const [categories, setCategories] = useState([]);
  const [featured, setFeatured] = useState([]);
  const [hotDeals, setHotDeals] = useState([]);
  const [topSales, setTopSales] = useState([]);
  const [vouchers, setVouchers] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [brands, setBrands] = useState([]);

  useEffect(() => {
    fetch('/api/home/items/category').then((r) => r.json()).then((j) => j?.ok && setCategories(j.data || [])).catch(() => {});
    fetch('/api/home/items?featured=true&limit=10').then((r) => r.json()).then((j) => {
      if (j?.ok && Array.isArray(j.data) && j.data.length > 0) {
        setFeatured(j.data);
      } else {
        fetch('/api/home/items?limit=10').then((r2) => r2.json()).then((j2) => j2?.ok && setFeatured(j2.data || [])).catch(() => {});
      }
    }).catch(() => {});
    fetch('/api/home/items?discounted=true&sort=discount_desc&limit=10').then((r) => r.json()).then((j) => j?.ok && setHotDeals(j.data || [])).catch(() => {});
    fetch('/api/home/top-sales?limit=10').then((r) => r.json()).then((j) => j?.ok && setTopSales(j.data || [])).catch(() => {});
    fetch('/api/home/vouchers').then((r) => r.json()).then((j) => j?.ok && setVouchers((j.data || []).slice(0, 10))).catch(() => {});
    fetch('/api/home/reviews').then((r) => r.json()).then((j) => j?.ok && setReviews((j.data || []).slice(0, 10))).catch(() => {});
    fetch('/api/home/brands').then((r) => r.json()).then((j) => j?.ok && setBrands(j.data || [])).catch(() => {});
  }, []);

  return (
    <div className="w-full relative flex-1 min-h-[calc(100vh-3.5rem)] flex flex-col">
      <div className="hidden md:block">
        <Minibar />
      </div>
      <div className="w-full flex-1 md:pl-64 pb-12 divide-y divide-[var(--border)]">
        <Intro />
        <Categories categories={categories} />
        <FeaturedItems items={featured} />
        <Hotdeals items={hotDeals} />
        <TopSales items={topSales} />
        <Vouchers vouchers={vouchers} />
        <Reviews reviews={reviews} />
        <Brands brands={brands} />
      </div>
    </div>
  );
}
