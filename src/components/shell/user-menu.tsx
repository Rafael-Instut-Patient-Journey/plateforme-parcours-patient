import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { logout } from "@/modules/auth/actions";
import type { CurrentUser } from "@/modules/auth/types";
import { ROLE_LABELS } from "@/modules/auth/roles";

export function UserBlock({ user, compact = false }: { user: CurrentUser; compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      {compact ? null : (
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{user.name}</p>
          <p className="text-muted-foreground truncate text-xs">{ROLE_LABELS[user.role]}</p>
        </div>
      )}
      <form action={logout}>
        <Button
          type="submit"
          variant="ghost"
          size={compact ? "icon" : "sm"}
          aria-label="Se déconnecter"
        >
          <LogOut aria-hidden />
          {compact ? null : <span>Déconnexion</span>}
        </Button>
      </form>
    </div>
  );
}
