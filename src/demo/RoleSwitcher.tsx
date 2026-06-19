import type { User, UserRole } from "./subjects";
import { SEED_USERS } from "./subjects";

interface RoleSwitcherProps {
  currentUser: User;
  onSwitch: (user: User) => void;
}

export function RoleSwitcher({
  currentUser,
  onSwitch,
}: RoleSwitcherProps): React.JSX.Element {
  return (
    <div className="role-switcher">
      <span className="role-label">Logged in as:</span>
      <div className="role-buttons">
        {SEED_USERS.map((user) => (
          <button
            key={user.id}
            className={`btn role-btn role-${user.role} ${
              currentUser.id === user.id ? "role-active" : ""
            }`}
            onClick={() => onSwitch(user)}
          >
            {roleIcon(user.role)} {user.name}
          </button>
        ))}
      </div>
      <div className="role-badge-row">
        <span className={`badge role-badge-${currentUser.role}`}>
          {roleIcon(currentUser.role)} {currentUser.role.toUpperCase()}
        </span>
        <span className="hint">Abilities update instantly below ↓</span>
      </div>
    </div>
  );
}

function roleIcon(role: UserRole): string {
  switch (role) {
    case "admin": return "🛡";
    case "user": return "👤";
    case "guest": return "👁";
    default: {
      const _: never = role;
      return "?";
    }
  }
}
