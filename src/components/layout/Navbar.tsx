import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';

const NAV_LINKS = [
  { label: 'Hall of Fame', href: '/hall-of-fame' },
  { label: 'Recruit', href: '/recruit' },
  // { label: 'Challenges', href: '/challenges' }, coming soon
  // { label: 'Stack Radar', href: '/stack-radar' },
  // { label: 'Compat', href: '/compat' }, coming soon
  { label: 'Docs', href: '/docs' },
];

export function Navbar() {
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const { user, isLoading } = useAuth();

  return (
    <header className="sticky top-0 z-50 border-b border-white/5 bg-lp-bg/60 backdrop-blur-xl transition-colors">
      <div className="max-w-7xl mx-auto px-4 flex items-center justify-between h-14">
        <Link to="/" className="font-mono font-bold text-lg">
          The<span className="text-cyan-400">Last</span>CodeBender
        </Link>

        {/* Desktop nav */}
        <nav className="hidden md:flex gap-6">
          {NAV_LINKS.map(({ label, href }) => (
            <Link
              key={href}
              to={href}
              className={cn(
                "relative py-1 text-sm transition-colors duration-200 after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-left after:bg-cyan-400 after:transition-transform after:duration-300",
                location.pathname.startsWith(href)
                  ? 'text-cyan-400 after:scale-x-100'
                  : 'text-lp-muted hover:text-lp-text after:scale-x-0 hover:after:scale-x-100',
              )}
            >
              {label}
            </Link>
          ))}
        </nav>

        {!isLoading && (
          <div className="hidden md:block">
            {user ? (
              <Button size="sm" asChild>
                <Link to="/dashboard">Dashboard</Link>
              </Button>
            ) : (
              <Button size="sm" variant="outline" className="hover:bg-cyan-400 hover:text-black" asChild>
                <Link to="/login">Login</Link>
              </Button>
            )}
          </div>
        )}

        {/* Mobile menu */}
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild className="md:hidden">
            <Button variant="ghost" size="icon">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="flex flex-col gap-6 pt-10">
            <Link
              to="/"
              onClick={() => setOpen(false)}
              className="font-mono font-bold text-lg"
            >
              The<span className="text-cyan-400">Last</span>CodeBender
            </Link>
            <nav className="flex flex-col gap-4">
              {NAV_LINKS.map(({ label, href }) => (
                <Link
                  key={href}
                  to={href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    'text-sm transition-colors',
                    location.pathname.startsWith(href)
                      ? 'text-cyan-400'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {label}
                </Link>
              ))}
            </nav>
            {!isLoading && (
              <Button asChild className="mt-auto hover:bg-cyan-400 hover:text-black" variant={user ? 'default' : 'outline'}>
                <Link
                  to={user ? '/dashboard' : '/login'}
                  onClick={() => setOpen(false)}
                >
                  {user ? 'Dashboard' : 'Login'}
                </Link>
              </Button>
            )}
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}
