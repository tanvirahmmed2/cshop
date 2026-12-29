'use client';

import { useContext, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BiCategory,
  BiChevronDown,
  BiChevronRight,
  BiGift,
  BiStar,
} from 'react-icons/bi';
import { Context } from '../Context';

function compareCategories(a, b) {
  const orderA = Number.isFinite(Number(a?.sort_order)) ? Number(a.sort_order) : 0;
  const orderB = Number.isFinite(Number(b?.sort_order)) ? Number(b.sort_order) : 0;
  if (orderA !== orderB) return orderA - orderB;
  return String(a?.name || '').localeCompare(String(b?.name || ''));
}

function CategoryBranch({ category, childrenByParent, collapsedIds, onToggle, depth = 0 }) {
  const children = childrenByParent.get(category.id) || [];
  const hasChildren = children.length > 0;
  const isCollapsed = collapsedIds.has(category.id);

  return (
    <div>
      <div className="group flex items-center justify-between gap-1 rounded-md px-2 py-1.5 hover:bg-[var(--surface-hover)] transition-colors">
        <Link
          href={`/category/${category.slug}`}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-sm text-[var(--fg)] group-hover:text-[var(--primary)] transition-colors"
        >
          {depth === 0 ? (
            category.image_url ? (
              <img
                src={category.image_url}
                alt={category.name}
                className="h-5 w-5 shrink-0 rounded-sm object-cover"
              />
            ) : (
              <BiCategory className="h-4 w-4 shrink-0 text-[var(--fg-muted)] group-hover:text-[var(--primary)]" />
            )
          ) : null}
          <span className={`truncate ${depth > 0 ? 'text-[13px] text-[var(--fg-muted)] group-hover:text-[var(--primary)]' : ''}`}>
            {category.name}
          </span>
        </Link>
        {hasChildren ? (
          <button
            type="button"
            onClick={() => onToggle(category.id)}
            className="shrink-0 p-0.5 text-[var(--fg-subtle)] hover:text-[var(--primary)] cursor-pointer"
            aria-label={isCollapsed ? `Expand ${category.name}` : `Collapse ${category.name}`}
            aria-expanded={!isCollapsed}
          >
            {isCollapsed ? (
              <BiChevronRight className="h-4 w-4" />
            ) : (
              <BiChevronDown className="h-4 w-4" />
            )}
          </button>
        ) : null}
      </div>

      {hasChildren && !isCollapsed ? (
        <div className="ml-4 mt-0.5 space-y-0.5 border-l border-[var(--border)] pl-2">
          {children.map((child) => (
            <CategoryBranch
              key={child.id}
              category={child}
              childrenByParent={childrenByParent}
              collapsedIds={collapsedIds}
              onToggle={onToggle}
              depth={depth + 1}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

const Minibar = () => {
  const ctx = useContext(Context);
  const rawCategories = ctx?.categories;
  const [collapsedIds, setCollapsedIds] = useState(() => new Set());

  const { topCategories, childrenByParent } = useMemo(() => {
    const listAll = Array.isArray(rawCategories) ? rawCategories : [];
    const active = listAll.filter((c) => c.is_active !== false);
    const activeIds = new Set(active.map((c) => c.id));
    const byParent = new Map();
    const tops = [];

    for (const cat of active) {
      if (cat.parent_id && activeIds.has(cat.parent_id)) {
        const list = byParent.get(cat.parent_id) || [];
        list.push(cat);
        byParent.set(cat.parent_id, list);
      } else {
        tops.push(cat);
      }
    }

    tops.sort(compareCategories);
    for (const [, list] of byParent.entries()) {
      list.sort(compareCategories);
    }

    return { topCategories: tops, childrenByParent: byParent };
  }, [rawCategories]);

  function toggleCategory(id) {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <aside
      className="fixed top-14 bottom-0 left-0 z-20 w-64 flex flex-col border-r border-[var(--border)] bg-[var(--bg)] text-[var(--fg)]"
      aria-label="Categories sidebar"
    >
      {/* Top quick links pinned above divider */}
      <div className="shrink-0 px-2 py-3 space-y-0.5">
        <Link
          href="/vouchers"
          className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm font-medium text-[var(--fg)] hover:bg-[var(--surface-hover)] hover:text-[var(--primary)] transition-colors"
        >
          <BiGift className="h-4 w-4 shrink-0 text-[var(--fg-muted)]" />
          <span className="truncate">Offers</span>
        </Link>
        <Link
          href="/products"
          className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm font-medium text-[var(--fg)] hover:bg-[var(--surface-hover)] hover:text-[var(--primary)] transition-colors"
        >
          <BiStar className="h-4 w-4 shrink-0 text-[var(--fg-muted)]" />
          <span className="truncate">Products</span>
        </Link>
      </div>

      <div className="mx-3 shrink-0 border-b border-[var(--border)]" />

      {/* Parent-ordered category menu — scrolls ONLY when overflowing */}
      <nav className="flex-1 min-h-0 overflow-y-auto px-2 py-3 space-y-0.5">
        {topCategories.length === 0 ? (
          <p className="px-2 py-2 text-xs text-[var(--fg-subtle)]">
            No categories yet.
          </p>
        ) : (
          topCategories.map((cat) => (
            <CategoryBranch
              key={cat.id}
              category={cat}
              childrenByParent={childrenByParent}
              collapsedIds={collapsedIds}
              onToggle={toggleCategory}
            />
          ))
        )}
      </nav>
    </aside>
  );
};

export default Minibar;
