'use client';

import { useEffect, useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from 'recharts';
import { format, parseISO } from 'date-fns';
import type { Measurement } from '@/lib/types';

const FIELDS = [
  { key: 'chest_cm', label: 'Chest', color: '#3b82f6' },
  { key: 'belly_cm', label: 'Belly', color: '#ef4444' },
  { key: 'right_arm_cm', label: 'Right arm', color: '#10b981' },
  { key: 'left_arm_cm', label: 'Left arm', color: '#14b8a6' },
  { key: 'right_leg_cm', label: 'Right leg', color: '#f59e0b' },
  { key: 'left_leg_cm', label: 'Left leg', color: '#d97706' },
] as const;

type FieldKey = (typeof FIELDS)[number]['key'];

export default function MeasurementsPage() {
  const [rows, setRows] = useState<Measurement[]>([]);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const initial = Object.fromEntries(
    FIELDS.map((f) => [f.key, ''])
  ) as Record<FieldKey, string>;
  const [values, setValues] = useState<Record<FieldKey, string>>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    const r = await fetch('/api/measurements');
    const data: Measurement[] = await r.json();
    setRows(data);
  }

  useEffect(() => {
    refresh();
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload: Record<string, number | string | null> = {
        measured_on: date,
      };
      let any = false;
      for (const f of FIELDS) {
        const v = values[f.key].trim();
        if (v) {
          payload[f.key] = Number(v);
          any = true;
        } else {
          payload[f.key] = null;
        }
      }
      if (!any) {
        throw new Error('Enter at least one measurement');
      }
      const res = await fetch('/api/measurements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed');
      }
      setValues(initial);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed');
    } finally {
      setSaving(false);
    }
  }

  async function del(id: number) {
    await fetch(`/api/measurements/${id}`, { method: 'DELETE' });
    await refresh();
  }

  const chartData = rows.map((r) => ({
    date: r.measured_on,
    label: format(parseISO(r.measured_on), 'MMM d'),
    chest_cm: r.chest_cm != null ? Number(r.chest_cm) : null,
    belly_cm: r.belly_cm != null ? Number(r.belly_cm) : null,
    right_arm_cm: r.right_arm_cm != null ? Number(r.right_arm_cm) : null,
    left_arm_cm: r.left_arm_cm != null ? Number(r.left_arm_cm) : null,
    right_leg_cm: r.right_leg_cm != null ? Number(r.right_leg_cm) : null,
    left_leg_cm: r.left_leg_cm != null ? Number(r.left_leg_cm) : null,
  }));

  return (
    <div className="px-4 py-6">
      <h1 className="text-2xl font-bold mb-1">Body Measurements</h1>
      <p className="text-sm text-zinc-500 mb-5">
        Track chest, belly, and right/left arms + legs in cm.
      </p>

      {chartData.length >= 2 && (
        <div className="bg-white rounded-2xl p-4 border border-zinc-100 mb-6">
          <ResponsiveContainer width="100%" height={280}>
            <LineChart
              data={chartData}
              margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#a1a1aa' }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#a1a1aa' }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              {FIELDS.map((f) => (
                <Line
                  key={f.key}
                  type="monotone"
                  dataKey={f.key}
                  name={f.label}
                  stroke={f.color}
                  strokeWidth={2}
                  connectNulls
                  dot={{ r: 3, fill: f.color }}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      <form
        onSubmit={submit}
        className="bg-white rounded-2xl p-4 border border-zinc-100 mb-6 space-y-3"
      >
        <h2 className="font-medium">New measurement</h2>
        <div>
          <label className="block text-xs text-zinc-500 mb-1">Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full rounded-lg border border-zinc-200 px-3 py-2 focus:border-zinc-900 focus:outline-none"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          {FIELDS.map((f) => (
            <div key={f.key}>
              <label className="block text-xs text-zinc-500 mb-1">
                {f.label} (cm)
              </label>
              <input
                type="number"
                step="0.1"
                inputMode="decimal"
                value={values[f.key]}
                onChange={(e) =>
                  setValues((v) => ({ ...v, [f.key]: e.target.value }))
                }
                className="w-full rounded-lg border border-zinc-200 px-3 py-2 focus:border-zinc-900 focus:outline-none"
                placeholder="—"
              />
            </div>
          ))}
        </div>
        {error && <p className="text-xs text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-lg bg-zinc-900 text-white py-2.5 font-medium disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Add measurement'}
        </button>
      </form>

      {rows.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-zinc-500 px-1">History</h2>
          {[...rows].reverse().map((r) => (
            <div
              key={r.id}
              className="bg-white rounded-xl px-4 py-3 border border-zinc-100"
            >
              <div className="flex items-center justify-between mb-1">
                <p className="text-sm font-medium">
                  {format(parseISO(r.measured_on), 'EEE, MMM d, yyyy')}
                </p>
                <button
                  onClick={() => del(r.id)}
                  className="text-xs text-zinc-400 hover:text-red-500 px-2 py-1"
                  aria-label="Delete"
                >
                  ✕
                </button>
              </div>
              <div className="text-xs text-zinc-500 flex flex-wrap gap-x-3 gap-y-1">
                {FIELDS.map(
                  (f) =>
                    r[f.key] != null && (
                      <span key={f.key}>
                        <span className="text-zinc-400">{f.label}:</span>{' '}
                        {Number(r[f.key]).toFixed(1)}cm
                      </span>
                    )
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
