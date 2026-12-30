'use client';

import { Suspense, useContext, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BiChevronDown, BiChevronRight, BiSearch, BiStore, BiUser, BiX } from 'react-icons/bi';
import { SITE_NAME } from '@/lib/database/secret';
import { AdminContext } from '@/components/admin/Context';

function isExactOrChild(pathname, href) {
  if (!href) return false;
  if (href === '/admin') return pathname === '/admin';
  return pathname === href || pathname.startsWith(`${href}/`);
}

function buildNestedTree(items) {
  const byPath = new Map(items.map((m) => [m.route_path, { ...m, children: [] }]));
  const roots = [];

  for (const mod of items) {
    const node = byPath.get(mod.route_path);
    // Find longest parent route_path inside the same group
    let parent = null;
    for (const candidate of items) {
      if (candidate.route_path === mod.route_path || candidate.route_path === '/admin') continue;
      if (mod.route_path.startsWith(`${candidate.route_path}/`)) {
        if (!parent || candidate.route_path.length > parent.route_path.length) {
          parent = candidate;
        }
      }
    }
    if (parent && byPath.has(parent.route_path)) {
      byPath.get(parent.route_path).children.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

function NavNode({ node, pathname, expandedNodes, onToggleNode, onNavigate, depth = 0 }) {
  const hasChildren = node.children.length > 0;
  const active = hasChildren
    ? pathname === node.route_path
    : isExactOrChild(pathname, node.route_path);
  const isExpanded = expandedNodes.has(node.route_path);

  return (
    <div>
      <div className="flex items-center justify-between gap-1">
        <Link
          href={node.route_path}
          onClick={() => {
            if (hasChildren) onToggleNode(node.route_path, true);
            onNavigate();
          }}
          className={`flex-1 min-w-0 truncate border-l-2 py-1.5 pl-3 pr-2 text-sm transition-colors ${
            depth > 0 ? 'text-[13px]' : ''
          } ${
            active
              ? 'border-[var(--primary)] text-[var(--primary)] font-medium'
              : 'border-transparent text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)]'
          }`}
        >
          {node.name}
        </Link>
        {hasChildren ? (
          <button
            type="button"
            onClick={() => onToggleNode(node.route_path)}
            aria-label={isExpanded ? `Collapse ${node.name}` : `Expand ${node.name}`}
            aria-expanded={isExpanded}
            className="shrink-0 p-1 text-[var(--fg-subtle)] hover:text-[var(--primary)] cursor-pointer"
          >
            {isExpanded ? <BiChevronDown className="h-4 w-4" /> : <BiChevronRight className="h-4 w-4" />}
          </button>
        ) : null}
      </div>
      {hasChildren && isExpanded ? (
        <div className="ml-3 mt-0.5 space-y-0.5 border-l border-[var(--border)] pl-1">
          {node.children.map((child) => (
            <NavNode
              key={child.route_path}
              node={child}
              pathname={pathname}
              expandedNodes={expandedNodes}
              onToggleNode={onToggleNode}
              onNavigate={onNavigate}
              depth={depth + 1}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function AdminSidebarInner({ modules = [] }) {
  const pathname = usePathname();
  const ctx = useContext(AdminContext);
  const open = Boolean(ctx?.sidebarOpen);
  const close = () => ctx?.setSidebarOpen?.(false);

  const [filter, setFilter] = useState('');
  const [openGroups, setOpenGroups] = useState(() => new Set());
  const [closedActiveGroups, setClosedActiveGroups] = useState(() => ({ path: pathname, ids: new Set() }));
  const [openNodes, setOpenNodes] = useState(() => new Set());
  const [closedActiveNodes, setClosedActiveNodes] = useState(() => ({ path: pathname, ids: new Set() }));

  const { groups, activeGroupSet, activeNodeSet } = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const sorted = [...modules].sort((a, b) => {
      const oa = Number.isFinite(Number(a?.sort_order)) ? Number(a.sort_order) : 999;
      const ob = Number.isFinite(Number(b?.sort_order)) ? Number(b.sort_order) : 999;
      if (oa !== ob) return oa - ob;
      return String(a?.name || '').localeCompare(String(b?.name || ''));
    });

    const map = new Map();
    const actGroups = new Set();
    const actNodes = new Set();

    for (const mod of sorted) {
      if (mod?.route_path === '/admin/profile') continue;
      if (q) {
        const hay = `${mod.name || ''} ${mod.group_name || ''} ${mod.route_path || ''}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      const g = mod.group_name || 'General';
      if (!map.has(g)) map.set(g, []);
      map.get(g).push(mod);
      if (isExactOrChild(pathname, mod.route_path)) {
        actGroups.add(g);
        actNodes.add(mod.route_path);
      }
    }

    const built = Array.from(map.entries()).map(([label, list]) => {
      const tree = buildNestedTree(list);
      for (const n of tree) {
        if (n.children.some((c) => isExactOrChild(pathname, c.route_path))) {
          actNodes.add(n.route_path);
        }
      }
      return [label, tree];
    });

    return { groups: built, activeGroupSet: actGroups, activeNodeSet: actNodes };
  }, [modules, filter, pathname]);

  const effectiveOpenGroups = useMemo(() => {
    if (filter.trim()) return new Set(groups.map(([label]) => label));
    const closed = closedActiveGroups.path === pathname ? closedActiveGroups.ids : new Set();
    const merged = new Set(openGroups);
    for (const g of activeGroupSet) {
      if (!closed.has(g)) merged.add(g);
    }
    return merged;
  }, [filter, groups, openGroups, activeGroupSet, closedActiveGroups, pathname]);

  const effectiveOpenNodes = useMemo(() => {
    if (filter.trim()) return new Set(groups.flatMap(([, tree]) => tree.filter((n) => n.children.length > 0).map((n) => n.route_path)));
    const closed = closedActiveNodes.path === pathname ? closedActiveNodes.ids : new Set();
    const merged = new Set(openNodes);
    for (const p of activeNodeSet) {
      if (!closed.has(p)) merged.add(p);
    }
    return merged;
  }, [filter, groups, openNodes, activeNodeSet, closedActiveNodes, pathname]);

  function toggleGroup(label) {
    const isOpen = effectiveOpenGroups.has(label);
    if (isOpen) {
      setOpenGroups((prev) => { const n = new Set(prev); n.delete(label); return n; });
      if (activeGroupSet.has(label)) {
        setClosedActiveGroups((prev) => {
          const base = prev.path === pathname ? prev.ids : new Set();
          const n = new Set(base); n.add(label);
          return { path: pathname, ids: n };
        });
      }
    } else {
      setOpenGroups((prev) => { const n = new Set(prev); n.add(label); return n; });
      setClosedActiveGroups((prev) => {
        if (prev.path !== pathname || !prev.ids.has(label)) return prev;
        const n = new Set(prev.ids); n.delete(label);
        return { path: pathname, ids: n };
      });
    }
  }

  function toggleNode(routePath, forceOpen = false) {
    const isOpen = effectiveOpenNodes.has(routePath);
    if (forceOpen || !isOpen) {
      setOpenNodes((prev) => { const n = new Set(prev); n.add(routePath); return n; });
      setClosedActiveNodes((prev) => {
        if (prev.path !== pathname || !prev.ids.has(routePath)) return prev;
        const n = new Set(prev.ids); n.delete(routePath);
        return { path: pathname, ids: n };
      });
    } else {
      setOpenNodes((prev) => { const n = new Set(prev); n.delete(routePath); return n; });
      if (activeNodeSet.has(routePath)) {
        setClosedActiveNodes((prev) => {
          const base = prev.path === pathname ? prev.ids : new Set();
          const n = new Set(base); n.add(routePath);
          return { path: pathname, ids: n };
        });
      }
    }
  }

  return (
    <>
      {open ? <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={close} /> : null}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-screen w-64 shrink-0 flex-col border-r border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] transition-transform lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Admin sidebar"
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--border)] px-4">
          <Link href="/admin" onClick={close} className="flex items-baseline gap-2 min-w-0">
            <span className="truncate text-base font-medium text-[var(--fg)] hover:text-[var(--primary)] transition-colors">
              {SITE_NAME}
            </span>
            <span className="text-[11px] text-[var(--fg-subtle)]">Admin</span>
          </Link>
          <button
            type="button"
            onClick={close}
            className="lg:hidden p-1 text-xl text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
            aria-label="Close sidebar"
          >
            <BiX />
          </button>
        </div>

        <div className="shrink-0 border-b border-[var(--border)] px-3 py-2.5">
          <div className="relative flex items-center">
            <BiSearch className="pointer-events-none absolute left-2.5 text-sm text-[var(--fg-subtle)]" />
            <input
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter menu..."
              className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] py-1.5 pl-8 pr-7 text-xs text-[var(--fg)] placeholder:text-[var(--fg-subtle)] outline-none focus:border-[var(--primary)]"
              aria-label="Filter admin menu"
            />
            {filter ? (
              <button
                type="button"
                onClick={() => setFilter('')}
                className="absolute right-2 text-[var(--fg-subtle)] hover:text-[var(--fg)] cursor-pointer"
                aria-label="Clear filter"
              >
                <BiX className="text-sm" />
              </button>
            ) : null}
          </div>
        </div>

        <nav className="flex-1 min-h-0 overflow-y-auto px-2 py-2">
          {groups.length === 0 ? (
            <p className="px-2 py-2 text-xs text-[var(--fg-subtle)]">No matching modules.</p>
          ) : (
            groups.map(([groupLabel, tree], idx) => {
              const isGroupOpen = effectiveOpenGroups.has(groupLabel);
              const isActiveGroup = activeGroupSet.has(groupLabel);
              return (
                <div
                  key={groupLabel}
                  className={idx === 0 ? 'py-1' : 'border-t border-[var(--border)] py-1'}
                >
                  <button
                    type="button"
                    onClick={() => toggleGroup(groupLabel)}
                    aria-expanded={isGroupOpen}
                    className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-[11px] font-medium uppercase tracking-wide transition-colors cursor-pointer ${
                      isActiveGroup ? 'text-[var(--primary)]' : 'text-[var(--fg-subtle)] hover:text-[var(--fg)]'
                    }`}
                  >
                    <span>{groupLabel}</span>
                    {isGroupOpen ? <BiChevronDown className="h-3.5 w-3.5" /> : <BiChevronRight className="h-3.5 w-3.5" />}
                  </button>
                  {isGroupOpen ? (
                    <div className="mt-0.5 space-y-0.5 pb-1.5">
                      {tree.map((node) => (
                        <NavNode
                          key={node.route_path}
                          node={node}
                          pathname={pathname}
                          expandedNodes={effectiveOpenNodes}
                          onToggleNode={toggleNode}
                          onNavigate={close}
                        />
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </nav>

        <div className="shrink-0 border-t border-[var(--border)] px-3 py-2.5 flex items-center justify-between gap-2 text-xs text-[var(--fg-muted)]">
          <Link
            href="/admin/profile"
            onClick={close}
            className={`inline-flex items-center gap-1.5 hover:text-[var(--fg)] transition-colors ${
              isExactOrChild(pathname, '/admin/profile') ? 'text-[var(--primary)] font-medium' : ''
            }`}
          >
            <BiUser className="text-sm" />
            <span>Profile</span>
          </Link>
          <Link href="/" className="inline-flex items-center gap-1 hover:text-[var(--fg)] transition-colors">
            <BiStore className="text-sm" />
            <span>Store</span>
          </Link>
        </div>
      </aside>
    </>
  );
}

export default function AdminSidebar({ modules = [] }) {
  return (
    <Suspense fallback={<aside className="fixed inset-y-0 left-0 z-50 hidden lg:block h-screen w-64 border-r border-[var(--border)] bg-[var(--bg)]" aria-label="Admin sidebar" />}>
      <AdminSidebarInner modules={modules} />
    </Suspense>
  );
}
