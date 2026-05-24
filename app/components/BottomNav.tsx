'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const tabs = [
  { href: '/', label: 'Today', icon: '🍽️' },
  { href: '/weight', label: 'Weight', icon: '⚖️' },
  { href: '/measurements', label: 'Body', icon: '📏' },
  { href: '/settings', label: 'Goals', icon: '🎯' },
];

export default function BottomNav() {
  const pathname = usePathname();
  if (pathname === '/login') return null;
  return (
    <nav className="fixed bottom-0 inset-x-0 z-10 border-t border-zinc-200 bg-white/95 backdrop-blur safe-bottom">
      <div className="mx-auto max-w-2xl grid grid-cols-4">
        {tabs.map((tab) => {
          const active = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex flex-col items-center justify-center py-3 text-xs font-medium ${
                active ? 'text-zinc-900' : 'text-zinc-400'
              }`}
            >
              <span className="text-lg mb-0.5">{tab.icon}</span>
              {tab.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
