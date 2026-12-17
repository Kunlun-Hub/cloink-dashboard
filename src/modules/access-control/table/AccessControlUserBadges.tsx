import UserBadge from "@components/ui/UserBadge";
import * as React from "react";
import { useUsers } from "@/contexts/UsersProvider";

type Props = {
  userIds?: string[];
};

// CLOINK: user-acl — renders the user ids of a rule side as badges, resolving
// names from the users context. Falls back to the bare id if the user is not
// in the current list (for example an older cache).
export function AccessControlUserBadges({ userIds }: Readonly<Props>) {
  const { users } = useUsers();

  if (!userIds || userIds.length === 0) return null;

  return (
    <>
      {userIds.map((id) => {
        const user = users?.find((candidate) => candidate.id === id);
        return (
          <UserBadge
            key={id}
            user={user}
            userId={id}
            className={"py-[3px]"}
          />
        );
      })}
    </>
  );
}
