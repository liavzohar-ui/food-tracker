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
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';

const FIELDS = [
  { key: 'chest_cm', label: 'Chest', color: 'var(--chart-2)' },
  { key: 'belly_cm', label: 'Belly', color: 'var(--chart-4)' },
  { key: 'right_arm_cm', label: 'Right arm', color: 'var(--chart-1)' },
  { key: 'left_arm_cm', label: 'Left arm', color: 'var(--chart-5)' },
  { key: 'right_leg_cm', label: 'Right leg', color: 'var(--chart-3)' },
  { key: 'left_leg_cm', label: 'Left leg', color: 'oklch(0.55 0.18 320)' },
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
      toast.success('Measurement saved');
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed');
    } finally {
      setSaving(false);
    }
  }

  async function del(id: number) {
    await fetch(`/api/measurements/${id}`, { method: 'DELETE' });
    toast.success('Entry removed');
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
    <div className="px-4 py-6 pb-24 space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Body</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Track chest, belly, and right/left arms + legs in cm.
        </p>
      </div>

      {chartData.length >= 2 && (
        <Card>
          <CardContent className="p-4">
            <ResponsiveContainer width="100%" height={280}>
              <LineChart
                data={chartData}
                margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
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
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>New measurement</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="date">Date</Label>
              <Input
                id="date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              {FIELDS.map((f) => (
                <div key={f.key} className="space-y-1.5">
                  <Label htmlFor={f.key}>{f.label} (cm)</Label>
                  <Input
                    id={f.key}
                    type="number"
                    step="0.1"
                    inputMode="decimal"
                    value={values[f.key]}
                    onChange={(e) =>
                      setValues((v) => ({ ...v, [f.key]: e.target.value }))
                    }
                    placeholder="—"
                  />
                </div>
              ))}
            </div>
            <Button type="submit" disabled={saving} className="w-full">
              {saving ? 'Saving…' : 'Add measurement'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {rows.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-xs font-medium text-muted-foreground uppercase tracking-wide px-1">
            History
          </h2>
          {[...rows].reverse().map((r) => (
            <Card key={r.id}>
              <CardContent className="px-4 py-3">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-sm font-medium">
                    {format(parseISO(r.measured_on), 'EEE, MMM d, yyyy')}
                  </p>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => del(r.id)}
                    className="h-7 w-7 text-muted-foreground hover:text-destructive"
                    aria-label="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
                <div className="text-xs text-muted-foreground flex flex-wrap gap-x-3 gap-y-1">
                  {FIELDS.map(
                    (f) =>
                      r[f.key] != null && (
                        <span key={f.key} className="tabular-nums">
                          <span className="text-muted-foreground/70">
                            {f.label}:
                          </span>{' '}
                          {Number(r[f.key]).toFixed(1)}cm
                        </span>
                      )
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
