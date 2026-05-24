'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { LogOut, Flame, Beef, Wheat, Droplet } from 'lucide-react';
import { toast } from 'sonner';
import { ThemeToggle } from '../components/ThemeToggle';

type GoalsForm = {
  calorie_goal: string;
  protein_goal: string;
  carbs_goal: string;
  fat_goal: string;
};

const FIELDS: {
  key: keyof GoalsForm;
  label: string;
  unit: string;
  placeholder: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    key: 'calorie_goal',
    label: 'Calories',
    unit: 'kcal',
    placeholder: '2000',
    icon: Flame,
  },
  {
    key: 'protein_goal',
    label: 'Protein',
    unit: 'grams',
    placeholder: '150',
    icon: Beef,
  },
  {
    key: 'carbs_goal',
    label: 'Carbs',
    unit: 'grams',
    placeholder: '250',
    icon: Wheat,
  },
  { key: 'fat_goal', label: 'Fat', unit: 'grams', placeholder: '70', icon: Droplet },
];

export default function SettingsPage() {
  const [form, setForm] = useState<GoalsForm>({
    calorie_goal: '',
    protein_goal: '',
    carbs_goal: '',
    fat_goal: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/goals')
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        setForm({
          calorie_goal: String(data.calorie_goal ?? 2000),
          protein_goal: String(data.protein_goal ?? 150),
          carbs_goal: String(data.carbs_goal ?? 250),
          fat_goal: String(data.fat_goal ?? 70),
        });
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/goals', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          calorie_goal: Number(form.calorie_goal),
          protein_goal: Number(form.protein_goal),
          carbs_goal: Number(form.carbs_goal),
          fat_goal: Number(form.fat_goal),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to save');
      }
      toast.success('Goals saved');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  }

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/login';
  }

  return (
    <div className="px-4 py-6 pb-24 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Goals</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Set your daily targets for each macro.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Daily targets</CardTitle>
          <CardDescription>
            Used to calculate &quot;remaining&quot; on the Today page.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : (
            <form onSubmit={save} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {FIELDS.map((f) => {
                  const Icon = f.icon;
                  return (
                    <div key={f.key} className="space-y-1.5">
                      <Label
                        htmlFor={f.key}
                        className="flex items-center gap-1.5 text-xs uppercase tracking-wide text-muted-foreground"
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {f.label}
                      </Label>
                      <div className="relative">
                        <Input
                          id={f.key}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          value={form[f.key]}
                          onChange={(e) =>
                            setForm({ ...form, [f.key]: e.target.value })
                          }
                          placeholder={f.placeholder}
                          className="pr-12 text-lg font-medium"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground pointer-events-none">
                          {f.unit}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
              <Button type="submit" disabled={saving} className="w-full">
                {saving ? 'Saving…' : 'Save goals'}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
          <CardDescription>
            Pick light, dark, or follow your phone&apos;s setting.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ThemeToggle />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button variant="outline" onClick={logout} className="w-full">
            <LogOut className="h-4 w-4" />
            Sign out
          </Button>
          <Separator />
          <p className="text-xs text-muted-foreground leading-relaxed">
            To change your password, update the{' '}
            <code className="font-mono text-foreground">APP_PASSWORD</code> env
            var in Vercel and redeploy.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
