'use client';

import { Suspense, useContext, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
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

function CategoryBranch({ category, childrenByParent, expandedIds, onToggle, depth = 0 }) {
  const children = childrenByParent.get(category.id) || [];
  const hasChildren = children.length > 0;
  const isExpanded = expandedIds.has(category.id);

  function handleParentClick() {
    if (!hasChildren) return;
    onToggle(category.id);
  }

  return (
    <div>
      <div className="group flex items-center justify-between gap-1 rounded-md px-2 py-1.5 hover:bg-[var(--surface-hover)] transition-colors">
        <Link
          href={`/category/${category.slug}`}
          onClick={handleParentClick}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-sm text-[var(--fg)] group-hover:text-[var(--primary)] transition-colors"
          aria-expanded={hasChildren ? isExpanded : undefined}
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
            aria-label={isExpanded ? `Collapse ${category.name}` : `Expand ${category.name}`}
            aria-expanded={isExpanded}
          >
            {isExpanded ? (
              <BiChevronDown className="h-4 w-4" />
            ) : (
              <BiChevronRight className="h-4 w-4" />
            )}
          </button>
        ) : null}
      </div>

      {hasChildren && isExpanded ? (
        <div className="ml-4 mt-0.5 space-y-0.5 border-l border-[var(--border)] pl-2">
          {children.map((child) => (
            <CategoryBranch
              key={child.id}
              category={child}
              childrenByParent={childrenByParent}
              expandedIds={expandedIds}
              onToggle={onToggle}
              depth={depth + 1}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

const MinibarInner = () => {
  const ctx = useContext(Context);
  const pathname = usePathname();
  const rawCategories = ctx?.categories;
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [closedActiveIds, setClosedActiveIds] = useState(() => ({ path: pathname, ids: new Set() }));

  const { topCategories, childrenByParent, activeAncestors } = useMemo(() => {
    const listAll = Array.isArray(rawCategories) ? rawCategories : [];
    const active = listAll.filter((c) => c.is_active !== false);
    const activeIds = new Set(active.map((c) => c.id));
    const byId = new Map(active.map((c) => [c.id, c]));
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

    // Auto-expand the active category route & its ancestors across layout remounts
    const ancestors = new Set();
    const match = typeof pathname === 'string' ? pathname.match(/^\/category\/([^/]+)/) : null;
    if (match) {
      const slug = decodeURIComponent(match[1]);
      let cur = active.find((c) => c.slug === slug);
      while (cur) {
        ancestors.add(cur.id);
        cur = cur.parent_id ? byId.get(cur.parent_id) : null;
      }
    }

    return { topCategories: tops, childrenByParent: byParent, activeAncestors: ancestors };
  }, [rawCategories, pathname]);

  const effectiveExpandedIds = useMemo(() => {
    const closed = closedActiveIds.path === pathname ? closedActiveIds.ids : new Set();
    const merged = new Set(expandedIds);
    for (const id of activeAncestors) {
      if (!closed.has(id)) merged.add(id);
    }
    return merged;
  }, [expandedIds, activeAncestors, closedActiveIds, pathname]);

  function toggleCategory(id) {
    const currentlyExpanded = effectiveExpandedIds.has(id);
    if (currentlyExpanded) {
      setExpandedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      if (activeAncestors.has(id)) {
        setClosedActiveIds((prev) => {
          const base = prev.path === pathname ? prev.ids : new Set();
          const next = new Set(base);
          next.add(id);
          return { path: pathname, ids: next };
        });
      }
    } else {
      setExpandedIds((prev) => {
        const next = new Set(prev);
        next.add(id);
        return next;
      });
      setClosedActiveIds((prev) => {
        if (prev.path !== pathname || !prev.ids.has(id)) return prev;
        const next = new Set(prev.ids);
        next.delete(id);
        return { path: pathname, ids: next };
      });
    }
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
              expandedIds={effectiveExpandedIds}
              onToggle={toggleCategory}
            />
          ))
        )}
      </nav>
    </aside>
  );
};

const Minibar = () => (
  <Suspense
    fallback={
      <aside
        className="fixed top-14 bottom-0 left-0 z-20 w-64 border-r border-[var(--border)] bg-[var(--bg)]"
        aria-label="Categories sidebar"
      />
    }
  >
    <MinibarInner />
  </Suspense>
);

export default Minibar;
