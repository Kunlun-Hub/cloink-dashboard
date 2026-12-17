import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@components/HoverCard";
import { ScrollArea } from "@components/ScrollArea";
import { BADGE_LIMITS, collapseBadges } from "@components/ui/collapseBadges";
import { CollapsedBadge } from "@components/ui/CollapsedBadge";
import MultipleGroups, {
  MultipleGroupsRows,
  sortGroupsForDisplay,
} from "@components/ui/MultipleGroups";
import TextWithTooltip from "@components/ui/TextWithTooltip";
import { userBadgeLabel } from "@components/ui/UserBadge";
import * as React from "react";
import { useUsers } from "@/contexts/UsersProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { Group } from "@/interfaces/Group";
import { User } from "@/interfaces/User";
import { AccessControlUserBadges } from "@/modules/access-control/table/AccessControlUserBadges";
import { SmallUserAvatar } from "@/modules/users/SmallUserAvatar";
import { localizeGroupName } from "@/utils/serverLabels";

type Props = {
  groups: Group[];
  userIds: string[];
  showResources?: boolean;
  showUsers?: boolean;
  disableRedirect?: boolean;
};

type UserRow = {
  id: string;
  user?: User;
};

// CLOINK: user-acl — one user row of the combined hover card: avatar, display
// name and email, falling back to the bare id when the user is not loaded.
function AssignedUserRow({
  userId,
  user,
}: Readonly<{ userId: string; user?: User }>) {
  const displayName = userBadgeLabel(user, userId);
  const email =
    user?.email && user.email !== displayName ? user.email : undefined;

  return (
    <div
      data-testid={"assigned-user-row"}
      className={"flex gap-2 items-center justify-between w-full"}
    >
      <div className={"flex gap-2 items-center min-w-0"}>
        <SmallUserAvatar
          name={user?.name}
          email={user?.email}
          id={user?.id ?? userId}
        />
        <div className={"flex flex-col text-xs min-w-0"}>
          <span className={"text-nb-gray-200"}>
            <TextWithTooltip text={displayName} maxChars={500} />
          </span>
          {email && (
            <span className={"text-nb-gray-350 font-light"}>
              <TextWithTooltip text={email} maxChars={500} />
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

// CLOINK: user-acl — renders both group and user badges for one rule side,
// collapsing the overflow into a +N badge. The whole row shares one hover
// card with separate sections for assigned groups and assigned users.
export function AccessControlSideBadges({
  groups,
  userIds,
  showResources = false,
  showUsers = false,
  disableRedirect = false,
}: Readonly<Props>) {
  const { users } = useUsers();
  const { t } = useI18n();

  const collapsed = collapseBadges(groups, userIds);
  const orderedGroups = sortGroupsForDisplay(groups);
  const userRows: UserRow[] = userIds.map((id) => ({
    id,
    user: users?.find((candidate) => candidate.id === id),
  }));
  const hiddenNames = [
    ...collapsed.hiddenGroups.map((group) =>
      localizeGroupName(group.name, t),
    ),
    ...collapsed.hiddenUsers.map((id) =>
      userBadgeLabel(
        users?.find((candidate) => candidate.id === id),
        id,
      ),
    ),
  ];

  if (orderedGroups.length === 0 && userRows.length === 0) return null;

  return (
    <HoverCard openDelay={200} closeDelay={100}>
      <HoverCardTrigger asChild={true}>
        <div
          className={"inline-flex items-center gap-1"}
          data-testid={"side-badges-trigger"}
        >
          {collapsed.visibleGroups.length > 0 && (
            <MultipleGroups
              groups={collapsed.visibleGroups}
              showResources={showResources}
              showUsers={showUsers}
              disableRedirect={disableRedirect}
              countOnly
              countThreshold={BADGE_LIMITS.groups}
              disableHoverCard
            />
          )}
          <AccessControlUserBadges userIds={collapsed.visibleUsers} />
          <CollapsedBadge count={collapsed.hiddenCount} names={hiddenNames} />
        </div>
      </HoverCardTrigger>
      <HoverCardContent
        className={"p-0"}
        onClick={(e) => e.stopPropagation()}
      >
        <ScrollArea
          className={"max-h-[285px] overflow-y-auto flex flex-col px-5 pt-3"}
        >
          {orderedGroups.length > 0 && (
            <div data-testid={"assigned-groups-section"}>
              <div className={"text-sm font-medium text-left"}>
                {t("groups.assignedGroups")}
              </div>
              <div className={"pt-3"}>
                <MultipleGroupsRows
                  groups={orderedGroups}
                  showResources={showResources}
                  showUsers={showUsers}
                  disableRedirect={disableRedirect}
                />
              </div>
            </div>
          )}
          {userRows.length > 0 && (
            <div data-testid={"assigned-users-section"}>
              <div className={"text-sm font-medium text-left"}>
                {t("accessControl.assignedUsers")}
              </div>
              <div
                className={
                  "flex flex-col gap-2 items-start pt-3 mb-2 last:pb-2"
                }
              >
                {userRows.map(({ id, user }) => (
                  <AssignedUserRow key={id} userId={id} user={user} />
                ))}
              </div>
            </div>
          )}
        </ScrollArea>
      </HoverCardContent>
    </HoverCard>
  );
}
