'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from '@/components/ui/Toaster';

export default function DeliveryZonesPage() {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [districtName, setDistrictName] = useState('');
  const [charge, setCharge] = useState('120');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      const r = await fetch(`/api/admin/delivery-zones${q}`);
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) setRows(Array.isArray(j.data) ? j.data : []);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  async function addZone(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const r = await fetch('/api/admin/delivery-zones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ district_name: districtName, delivery_charge: Number(charge) }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) return toast.error(j.error || 'Could not add zone.');
      setDistrictName('');
      setCharge('120');
      toast.success('Delivery zone added.');
      load();
    } finally {
      setSaving(false);
    }
  }

  async function updateZone(row, patch) {
    const r = await fetch('/api/admin/delivery-zones', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: row.id, ...patch }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) return toast.error(j.error || 'Could not update zone.');
    toast.success(`Updated ${row.district_name}.`);
    load();
  }

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Delivery Zones</h1>
          <p className="panel-subtitle">Manage delivery charges by Bangladesh district used on checkout and parcel sales.</p>
        </div>
        <span className="panel-badge">Districts: {rows.length}</span>
      </div>

      <form onSubmit={addZone} className="panel-card grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
        <div className="sm:col-span-2">
          <label className="panel-label">District Name</label>
          <input required value={districtName} onChange={(e) => setDistrictName(e.target.value)} placeholder="e.g. Dhaka" className="input-style" />
        </div>
        <div>
          <label className="panel-label">Delivery Charge (৳)</label>
          <input required type="number" min="0" step="1" value={charge} onChange={(e) => setCharge(e.target.value)} className="input-style" />
        </div>
        <button type="submit" disabled={saving} className="magic-btn-primary cursor-pointer disabled:opacity-50">
          {saving ? 'Adding...' : '+ Add Zone'}
        </button>
      </form>

      <div className="panel-card !p-3">
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search district..." className="input-style max-w-xs" />
      </div>

      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead>
            <tr>
              <th>District</th>
              <th>Delivery Charge (৳)</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={4} className="panel-empty"><span className="loader loader-sm" /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={4} className="panel-empty">No districts found.</td></tr>
            ) : rows.map((row) => (
              <tr key={row.id}>
                <td className="font-medium">{row.district_name}</td>
                <td>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    defaultValue={Number(row.delivery_charge)}
                    onBlur={(e) => {
                      const v = Number(e.target.value);
                      if (Number.isFinite(v) && v >= 0 && v !== Number(row.delivery_charge)) {
                        updateZone(row, { delivery_charge: v });
                      }
                    }}
                    className="input-style !py-1 w-28 text-sm"
                  />
                </td>
                <td><span className="panel-badge">{row.is_active ? 'Active' : 'Inactive'}</span></td>
                <td>
                  <button
                    type="button"
                    onClick={() => updateZone(row, { is_active: !row.is_active })}
                    className="text-xs text-[var(--primary)] hover:underline cursor-pointer"
                  >
                    {row.is_active ? 'Disable' : 'Enable'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
