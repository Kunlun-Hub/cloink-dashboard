import Badge from "@components/Badge";
import TruncatedText from "@components/ui/TruncatedText";
import { cn } from "@utils/helpers";
import { XIcon } from "lucide-react";
import * as React from "react";
import { SmallUserAvatar } from "@/modules/users/SmallUserAvatar";

export type UserBadgeUser = {
  id?: string;
  name?: string;
  email?: string;
};

// CLOINK: user-acl — label used by the badge and by collapsed-badge titles.
export const userBadgeLabel = (
  user?: UserBadgeUser,
  fallbackId?: string,
) => user?.name || user?.email || user?.id || fallbackId || "";

type Props = {
  user?: UserBadgeUser;
  userId?: string;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  showX?: boolean;
  className?: string;
  maxChars?: number;
};

// CLOINK: user-acl — badge for a selected user, styled like GroupBadge so it
// sits beside groups in the selector trigger and in the policy table.
export default function UserBadge({
  user,
  userId,
  onClick,
  showX = false,
  className,
  maxChars = 20,
}: Readonly<Props>) {
  const id = user?.id ?? userId;
  const label = userBadgeLabel(user, id);

  return (
    <Badge
      key={id}
      useHover={!!onClick}
      data-testid={"user-badge"}
      variant={"gray-ghost"}
      title={label}
      className={cn("transition-all group whitespace-nowrap", className)}
      onClick={(e) => {
        e.preventDefault();
        onClick?.(e);
      }}
    >
      <SmallUserAvatar
        size={"sm"}
        name={user?.name}
        email={user?.email}
        id={id}
      />
      <TruncatedText text={label} maxChars={maxChars} />
      {showX && (
        <XIcon
          size={12}
          className={
            "cursor-pointer group-hover:text-nb-gray-100 transition-all shrink-0"
          }
        />
      )}
    </Badge>
  );
}
