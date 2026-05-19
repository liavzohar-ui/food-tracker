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
} from 'recharts';
import { format, parseISO } from 'date-fns';
import type { Weight } from '@/lib/types';

export default function WeightPage() {
  const [weights, setWeights] = useState<Weight[]>([]);
  const [weight, setWeight] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    const r = await fetch('/api/weight');
    const data: Weight[] = await r.json();
    setWeights(data);
    setLoading(false);
  }

  useEffect(() => {
    refresh();
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!weight.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/weight', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          weight_kg: Number(weight),
          measured_on: date,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed');
      }
      setWeight('');
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed');
    } finally {
      setSaving(false);
    }
  }

  async function del(id: number) {
    await fetch(`/api/weight/${id}`, { method: 'DELETE' });
    await refresh();
  }

  const chartData = weights.map((w) => ({
    date: w.measured_on,
    weight: Number(w.weight_kg),
    label: format(parseISO(w.measured_on), 'MMM d'),
  }));

  const latest = weights[weights.length - 1];
  const first = weights[0];
  const change =
    latest && first ? Number(latest.weight_kg) - Number(first.weight_kg) : 0;

  return (
    <div className="px-4 py-6">
      <h1 className="text-2xl font-bold mb-1">Weight</h1>
      <p className="text-sm text-zinc-500 mb-5">
        Weekly weigh-ins, tracked over time.
      </p>

      {!loading && weights.length > 0 && (
        <div className="grid grid-cols-2 gap-3 mb-6">
          <div className="bg-white rounded-2xl p-4 border border-zinc-100">
            <p className="text-xs text-zinc-500 uppercase">Current</p>
            <p className="text-2xl font-bold mt-1">
              {Number(latest.weight_kg).toFixed(1)}
              <span className="text-sm font-normal text-zinc-400"> kg</span>
            </p>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-zinc-100">
            <p className="text-xs text-zinc-500 uppercase">Change</p>
            <p
              className={`text-2xl font-bold mt-1 ${
                change > 0
                  ? 'text-red-500'
                  : change < 0
                  ? 'text-emerald-500'
                  : ''
              }`}
            >
              {change > 0 ? '+' : ''}
              {change.toFixed(1)}
              <span className="text-sm font-normal text-zinc-400"> kg</span>
            </p>
          </div>
        </div>
      )}

      {chartData.length >= 2 && (
        <div className="bg-white rounded-2xl p-4 border border-zinc-100 mb-6">
          <ResponsiveContainer width="100%" height={220}>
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
                domain={['dataMin - 2', 'dataMax + 2']}
                tick={{ fontSize: 11, fill: '#a1a1aa' }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip />
              <Line
                type="monotone"
                dataKey="weight"
                stroke="#18181b"
                strokeWidth={2}
                dot={{ r: 4, fill: '#18181b' }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      <form onSubmit={submit} className="bg-white rounded-2xl p-4 border border-zinc-100 mb-6 space-y-3">
        <h2 className="font-medium">Add new weigh-in</h2>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-zinc-500 mb-1">Weight (kg)</label>
            <input
              type="number"
              step="0.1"
              inputMode="decimal"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 focus:border-zinc-900 focus:outline-none"
              placeholder="75.5"
            />
          </div>
          <div>
            <label className="block text-xs text-zinc-500 mb-1">Date</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 focus:border-zinc-900 focus:outline-none"
            />
          </div>
        </div>
        {error && <p className="text-xs text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={saving || !weight.trim()}
          className="w-full rounded-lg bg-zinc-900 text-white py-2.5 font-medium disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Add'}
        </button>
      </form>

      {weights.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-zinc-500 px-1">History</h2>
          {[...weights].reverse().map((w) => (
            <div
              key={w.id}
              className="bg-white rounded-xl px-4 py-3 border border-zinc-100 flex items-center justify-between"
            >
              <div>
                <p className="text-sm font-medium">
                  {Number(w.weight_kg).toFixed(1)} kg
                </p>
                <p className="text-xs text-zinc-500">
                  {format(parseISO(w.measured_on), 'EEE, MMM d, yyyy')}
                </p>
              </div>
              <button
                onClick={() => del(w.id)}
                className="text-xs text-zinc-400 hover:text-red-500 px-2 py-1"
                aria-label="Delete"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
