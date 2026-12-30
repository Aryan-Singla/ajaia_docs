import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, LogOut, Users } from 'lucide-react';
import type { UserSummary } from '../../shared/types';
import { getInitials } from '../utils/format';

interface AccountMenuProps {
  currentUser: UserSummary;
  demoAccounts: UserSummary[];
  onSwitchAccount: (email: string) => void;
  onLogout: () => void;
}

export function AccountMenu({
  currentUser,
  demoAccounts,
  onSwitchAccount,
  onLogout,
}: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  return (
    <div ref={ref} className="relative no-print">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full border border-gray-200 bg-white hover:bg-gray-50 transition-colors"
        aria-label="Account menu"
      >
        <span
          className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold text-white shrink-0"
          style={{ backgroundColor: currentUser.avatarColor }}
        >
          {getInitials(currentUser.name)}
        </span>
        <span className="hidden sm:inline text-sm font-medium text-gray-800 max-w-[120px] truncate">
          {currentUser.name.split(' ')[0]}
        </span>
        <ChevronDown className="w-3.5 h-3.5 text-gray-500" />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-72 bg-white border border-gray-200 rounded-xl shadow-xl z-40 overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 bg-gray-50/70">
            <p className="text-sm font-semibold text-gray-900 truncate">{currentUser.name}</p>
            <p className="text-xs text-gray-500 truncate">{currentUser.email}</p>
          </div>

          {demoAccounts.length > 0 && (
            <div className="py-1.5 border-b border-gray-100">
              <div className="px-4 py-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                <Users className="w-3 h-3" />
                Switch demo account
              </div>
              {demoAccounts.map((acc) => {
                const isActive = acc.id === currentUser.id;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      if (!isActive) onSwitchAccount(acc.email);
                    }}
                    className={`w-full px-4 py-2 flex items-center gap-2.5 text-left transition-colors ${
                      isActive ? 'bg-blue-50/60' : 'hover:bg-gray-50'
                    }`}
                  >
                    <span
                      className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-semibold text-white shrink-0"
                      style={{ backgroundColor: acc.avatarColor }}
                    >
                      {getInitials(acc.name)}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">{acc.name}</p>
                      <p className="text-[11px] text-gray-500 truncate">{acc.title}</p>
                    </div>
                    {isActive && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}

          <div className="p-1.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onLogout();
              }}
              className="w-full px-3 py-2 flex items-center gap-2 text-sm text-gray-700 hover:bg-red-50 hover:text-red-700 rounded-lg transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
