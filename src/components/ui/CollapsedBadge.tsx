import Badge from "@components/Badge";
import { cn } from "@utils/helpers";
import * as React from "react";

type Props = {
  count: number;
  // Names of every badge this +N stands for, listed on hover.
  names: string[];
  className?: string;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
};

// CLOINK: user-acl — "+N" summary badge for collapsed groups/users. Clicking
// it (editor) expands the full selection; in the table it only shows a title.
export function CollapsedBadge({
  count,
  names,
  className,
  onClick,
}: Readonly<Props>) {
  if (count <= 0) return null;

  const label = names.filter(Boolean).join(", ");

  return (
    <Badge
      variant={"gray-ghost"}
      useHover={!!onClick}
      data-testid={"collapsed-badges"}
      title={label}
      aria-label={label}
      className={cn(
        "py-[3px] whitespace-nowrap",
        !onClick && "cursor-default",
        className,
      )}
      onClick={onClick}
    >
      +{count}
    </Badge>
  );
}
