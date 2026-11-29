import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useAllBenders } from '@/hooks/useBenders';
import { ClaimRankDialog } from './ClaimRankDialog';

interface ClaimRankButtonProps {
  className?: string;
  children: ReactNode;
}

/** Opens the rank picker. Developers who already hold a rank go straight to their dashboard. */
export function ClaimRankButton({ className, children }: ClaimRankButtonProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: rows } = useAllBenders();
  const [open, setOpen] = useState(false);

  const alreadyClaimed = !!user && !!rows?.some((r) => r.github_login.toLowerCase() === user.github_login.toLowerCase());

  return (
    <>
      <button type="button" className={className} onClick={() => (alreadyClaimed ? navigate('/dashboard') : setOpen(true))}>
        {children}
      </button>
      <ClaimRankDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
