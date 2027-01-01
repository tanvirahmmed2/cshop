'use client';

import { useEffect, useState } from 'react';
import Minibar from '@/components/home/bars/Minibar';
import Banner from '@/components/home/pages/Banner';
import Categories from '@/components/home/pages/Categories';
import FeaturedItems from '@/components/home/pages/FeaturedItems';
import Hotdeals from '@/components/home/pages/Hotdeals';
import TopSales from '@/components/home/pages/TopSales';
import Vouchers from '@/components/home/pages/Vouchers';
import Reviews from '@/components/home/pages/Reviews';
import Brands from '@/components/home/pages/Brands';

export default function HomePage() {
  const [categories, setCategories] = useState(null);
  const [featured, setFeatured] = useState(null);
  const [hotDeals, setHotDeals] = useState(null);
  const [topSales, setTopSales] = useState(null);
  const [vouchers, setVouchers] = useState(null);
  const [reviews, setReviews] = useState(null);
  const [brands, setBrands] = useState(null);

  useEffect(() => {
    let active = true;

    fetch('/api/home/items/category?limit=20&sort=latest')
      .then((r) => r.json())
      .then((j) => active && setCategories(j?.ok && Array.isArray(j.data) ? j.data : []))
      .catch(() => active && setCategories([]));

    fetch('/api/home/items?featured=true&limit=10')
      .then((r) => r.json())
      .then((j) => {
        if (!active) return;
        if (j?.ok && Array.isArray(j.data) && j.data.length > 0) {
          setFeatured(j.data);
        } else {
          fetch('/api/home/items?limit=10')
            .then((r2) => r2.json())
            .then((j2) => active && setFeatured(j2?.ok && Array.isArray(j2.data) ? j2.data : []))
            .catch(() => active && setFeatured([]));
        }
      })
      .catch(() => active && setFeatured([]));

    fetch('/api/home/items?discounted=true&sort=discount_desc&limit=10')
      .then((r) => r.json())
      .then((j) => active && setHotDeals(j?.ok && Array.isArray(j.data) ? j.data : []))
      .catch(() => active && setHotDeals([]));

    fetch('/api/home/top-sales?limit=10')
      .then((r) => r.json())
      .then((j) => active && setTopSales(j?.ok && Array.isArray(j.data) ? j.data : []))
      .catch(() => active && setTopSales([]));

    fetch('/api/home/vouchers')
      .then((r) => r.json())
      .then((j) => active && setVouchers(j?.ok && Array.isArray(j.data) ? j.data.slice(0, 10) : []))
      .catch(() => active && setVouchers([]));

    fetch('/api/home/reviews')
      .then((r) => r.json())
      .then((j) => active && setReviews(j?.ok && Array.isArray(j.data) ? j.data.slice(0, 10) : []))
      .catch(() => active && setReviews([]));

    fetch('/api/home/brands')
      .then((r) => r.json())
      .then((j) => active && setBrands(j?.ok && Array.isArray(j.data) ? j.data : []))
      .catch(() => active && setBrands([]));

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="w-full relative flex-1 min-h-[calc(100vh-3.5rem)] flex flex-col">
      <div className="hidden md:block">
        <Minibar />
      </div>
      <div className="w-full flex-1 md:pl-64 pb-12 divide-y divide-[var(--border)]">
        <Banner src="/banner.png" alt="Featured Banner" href="/products" priority />
        {categories?.length > 0 ? <Categories categories={categories} /> : null}
        {featured?.length > 0 ? <FeaturedItems items={featured} /> : null}
        <Banner src="/banner_2.png" alt="Promotional Banner 2" href="/products" />
        {hotDeals?.length > 0 ? <Hotdeals items={hotDeals} /> : null}
        {topSales?.length > 0 ? <TopSales items={topSales} /> : null}
        <Banner src="/banner_3.png" alt="Promotional Banner 3" href="/vouchers" />
        {vouchers?.length > 0 ? <Vouchers vouchers={vouchers} /> : null}
        <Banner src="/banner_4.png" alt="Promotional Banner 4" href="/category" />
        {reviews?.length > 0 ? <Reviews reviews={reviews} /> : null}
        {brands?.length > 0 ? <Brands brands={brands} /> : null}
      </div>
    </div>
  );
}
