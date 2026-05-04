import { Link, useLocation } from 'react-router-dom';
import { UtensilsCrossed, ChefHat, BarChart3, LogOut } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import type { Permission } from '@/types';

const ALL_LINKS: { to: string; label: string; icon: React.ReactNode; permission: Permission }[] = [
  { to: '/dining-room', label: 'Dining Room', icon: <UtensilsCrossed size={18} />, permission: 'DINING_ROOM' },
  { to: '/kitchen',     label: 'Kitchen',     icon: <ChefHat size={18} />,         permission: 'KITCHEN'     },
  { to: '/management',  label: 'Management',  icon: <BarChart3 size={18} />,        permission: 'MANAGEMENT'  },
];

export function Navbar() {
  const { user, logout, connected } = useAuth();
  const { pathname } = useLocation();

  if (!user) return null;

  const visible = ALL_LINKS.filter(l => user.permissions.includes(l.permission));

  return (
    <nav className="bg-brand-700 text-white shadow-lg">
      <div className="max-w-7xl mx-auto px-4 flex items-center justify-between h-14">
        <div className="flex items-center gap-6">
          <span className="font-bold text-lg tracking-tight">RestaurantFlow</span>
          <div className="flex gap-1">
            {visible.map(l => (
              <Link
                key={l.to}
                to={l.to}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                  pathname.startsWith(l.to) ? 'bg-white/20' : 'hover:bg-white/10'
                }`}
              >
                {l.icon}
                {l.label}
              </Link>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span
            title={connected ? 'Real-time connected' : 'Real-time disconnected'}
            className={`flex items-center gap-1.5 text-xs px-2 py-0.5 rounded-full ${
              connected ? 'bg-green-500/20 text-green-200' : 'bg-red-500/20 text-red-300'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${connected ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`} />
            {connected ? 'live' : 'offline'}
          </span>
          <span className="opacity-80">{user.name}</span>
          <button onClick={logout} className="p-1.5 hover:bg-white/10 rounded-md transition-colors">
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </nav>
  );
}
