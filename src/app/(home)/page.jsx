'use client';

import { useEffect, useState } from 'react';
import Intro from '@/components/home/pages/Intro';
import Categories from '@/components/home/pages/Categories';
import FeaturedItems from '@/components/home/pages/FeaturedItems';
import TopSales from '@/components/home/pages/TopSales';
import Vouchers from '@/components/home/pages/Vouchers';
import Reviews from '@/components/home/pages/Reviews';

export default function HomePage() {
  const [categories, setCategories] = useState([]);
  const [featured, setFeatured] = useState([]);
  const [topSales, setTopSales] = useState([]);
  const [vouchers, setVouchers] = useState([]);
  const [reviews, setReviews] = useState([]);

  useEffect(() => {
    fetch('/api/home/items/category').then((r) => r.json()).then((j) => j?.ok && setCategories(j.data || [])).catch(() => { });
    fetch('/api/home/items?limit=8').then((r) => r.json()).then((j) => j?.ok && setFeatured(j.data || [])).catch(() => { });
    fetch('/api/home/top-sales').then((r) => r.json()).then((j) => j?.ok && setTopSales(j.data || [])).catch(() => { });
    fetch('/api/home/vouchers').then((r) => r.json()).then((j) => j?.ok && setVouchers(j.data || [])).catch(() => { });
    fetch('/api/home/reviews').then((r) => r.json()).then((j) => j?.ok && setReviews(j.data || [])).catch(() => { });
  }, []);

  return (
    <div className="pb-12 w-full flex-1">
      <Intro />
      <Categories categories={categories} />
      <FeaturedItems items={featured} />
      <Vouchers vouchers={vouchers} />
      <TopSales items={topSales} />
      <Reviews reviews={reviews} />
    </div>
  );
}

