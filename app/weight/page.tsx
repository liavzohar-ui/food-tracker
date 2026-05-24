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
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Trash2, TrendingDown, TrendingUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

export default function WeightPage() {
  const [weights, setWeights] = useState<Weight[]>([]);
  const [weight, setWeight] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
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
      toast.success('Weight saved');
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed');
    } finally {
      setSaving(false);
    }
  }

  async function del(id: number) {
    await fetch(`/api/weight/${id}`, { method: 'DELETE' });
    toast.success('Entry removed');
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
    <div className="px-4 py-6 pb-24 space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Weight</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Weekly weigh-ins, tracked over time.
        </p>
      </div>

      {!loading && weights.length > 0 && (
        <div className="grid grid-cols-2 gap-3">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs uppercase font-medium text-muted-foreground tracking-wide">
                Current
              </p>
              <p className="text-2xl font-bold tabular-nums mt-1">
                {Number(latest.weight_kg).toFixed(1)}
                <span className="text-sm font-normal text-muted-foreground">
                  {' '}
                  kg
                </span>
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs uppercase font-medium text-muted-foreground tracking-wide">
                Total change
              </p>
              <p
                className={cn(
                  'text-2xl font-bold tabular-nums mt-1 flex items-center gap-1',
                  change > 0
                    ? 'text-destructive'
                    : change < 0
                    ? 'text-chart-1'
                    : ''
                )}
              >
                {change > 0 && <TrendingUp className="h-5 w-5" />}
                {change < 0 && <TrendingDown className="h-5 w-5" />}
                {change > 0 ? '+' : ''}
                {change.toFixed(1)}
                <span className="text-sm font-normal text-muted-foreground">
                  {' '}
                  kg
                </span>
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {chartData.length >= 2 && (
        <Card>
          <CardContent className="p-4">
            <ResponsiveContainer width="100%" height={220}>
              <LineChart
                data={chartData}
                margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="var(--border)"
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  domain={['dataMin - 2', 'dataMax + 2']}
                  tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    background: 'var(--popover)',
                    border: '1px solid var(--border)',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="weight"
                  stroke="var(--foreground)"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: 'var(--foreground)' }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Add weigh-in</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="kg">Weight (kg)</Label>
                <Input
                  id="kg"
                  type="number"
                  step="0.1"
                  inputMode="decimal"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  placeholder="75.5"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="date">Date</Label>
                <Input
                  id="date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
            </div>
            <Button
              type="submit"
              disabled={saving || !weight.trim()}
              className="w-full"
            >
              {saving ? 'Saving…' : 'Add'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {weights.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-xs font-medium text-muted-foreground uppercase tracking-wide px-1">
            History
          </h2>
          {[...weights].reverse().map((w) => (
            <Card key={w.id}>
              <CardContent className="px-4 py-3 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium tabular-nums">
                    {Number(w.weight_kg).toFixed(1)} kg
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {format(parseISO(w.measured_on), 'EEE, MMM d, yyyy')}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => del(w.id)}
                  className="h-8 w-8 text-muted-foreground hover:text-destructive"
                  aria-label="Delete"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
