'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { UtensilsCrossed, Scale, Ruler, Target } from 'lucide-react';
import { cn } from '@/lib/utils';

const tabs = [
  { href: '/', label: 'Today', icon: UtensilsCrossed },
  { href: '/weight', label: 'Weight', icon: Scale },
  { href: '/measurements', label: 'Body', icon: Ruler },
  { href: '/settings', label: 'Goals', icon: Target },
];

export default function BottomNav() {
  const pathname = usePathname();
  if (pathname === '/login') return null;
  return (
    <nav className="fixed bottom-0 inset-x-0 z-10 border-t border-border bg-background/95 backdrop-blur">
      <div className="mx-auto max-w-2xl grid grid-cols-4">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                'flex flex-col items-center justify-center py-2.5 text-[11px] font-medium transition-colors',
                active ? 'text-foreground' : 'text-muted-foreground'
              )}
            >
              <Icon className={cn('h-5 w-5 mb-0.5', active && 'stroke-[2.5]')} />
              {tab.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
