"use client";

import { DropdownInfoText } from "@components/DropdownInfoText";
import { DropdownInput } from "@components/DropdownInput";
import TextWithTooltip from "@components/ui/TextWithTooltip";
import { VirtualScrollAreaList } from "@components/VirtualScrollAreaList";
import { useSearch } from "@hooks/useSearch";
import { sortBy, uniqBy } from "lodash";
import { UserCircle2 } from "lucide-react";
import * as React from "react";
import { useCallback, useMemo } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { SmallUserAvatar } from "@/modules/users/SmallUserAvatar";

// UsersPicker — single-select search list mirroring the Activity ›
// Audit Logs user filter. The value stored on the column filter is the
// user's email (matches PeersTable's user_email accessor).
export type UserOption = {
  id: string;
  name: string;
  email: string;
  external?: boolean;
};

type Props = {
  value: string | undefined;
  onChange: (next: string | undefined) => void;
  close: () => void;
  options: UserOption[];
};

const ALL_USERS_ID = "all-users";

export function UsersPicker({ value, onChange, close, options }: Props) {
  const { t } = useI18n();

  const searchPredicate = useCallback(
    (item: UserOption, query: string) => {
      const q = query.toLowerCase();
      if (
        item.email === "NetBird" &&
        t("users.cloinkSystem").toLowerCase().includes(q)
      )
        return true;
      if (item.name?.toLowerCase().includes(q)) return true;
      if (item.email?.toLowerCase().includes(q)) return true;
      return item.id.toLowerCase().startsWith(q);
    },
    [t],
  );

  const [filteredItems, search, setSearch] = useSearch(
    options.concat({
      id: ALL_USERS_ID,
      name: t("users.allUsers"),
      email: t("users.includeAllUsers"),
    }),
    searchPredicate,
    { filter: true, debounce: 150 },
  );

  const sortedOptions = useMemo(() => {
    const sorted = sortBy(
      uniqBy(filteredItems, (o) => o.email),
      ["external", "name"],
    );
    const allUsersIndex = sorted.findIndex((o) => o.id === ALL_USERS_ID);
    if (allUsersIndex > -1) {
      const allUsers = sorted.splice(allUsersIndex, 1)[0];
      sorted.unshift(allUsers);
    }
    return sorted;
  }, [filteredItems]);

  return (
    <div className={"w-full"}>
      <DropdownInput
        value={search}
        onChange={setSearch}
        placeholder={t("activity.searchUserPlaceholder")}
        hideEnterIcon={true}
      />

      {options.length === 0 && !search && (
        <div className={"max-w-xs mx-auto"}>
          <DropdownInfoText>
            {t("users.noUsersAvailable")}
          </DropdownInfoText>
        </div>
      )}

      {filteredItems.length === 0 && search !== "" && (
        <div className={"px-10"}>
          <DropdownInfoText>
            {t("users.noUsersMatchingSearch")}
          </DropdownInfoText>
        </div>
      )}

      {sortedOptions.length > 0 && (
        <VirtualScrollAreaList
          items={sortedOptions}
          estimatedItemHeight={48}
          maxHeight={300}
          scrollAreaClassName={"pt-0"}
          onSelect={(item) => {
            if (item.id === ALL_USERS_ID) {
              onChange(undefined);
            } else {
              onChange(item.email === value ? undefined : item.email);
            }
            close();
          }}
          renderItem={(user) => {
            const isSystemUser = user.email === "NetBird";
            const isSelected =
              value === user.email ||
              (user.id === ALL_USERS_ID && !value);
            return (
              <div
                className={"flex items-center gap-2 w-full"}
                data-selected={isSelected || undefined}
              >
                {user.id === ALL_USERS_ID ? (
                  <div
                    className={
                      "w-7 h-7 shrink-0 rounded-full flex items-center justify-center uppercase text-[9px] font-medium bg-sky-400 text-white"
                    }
                  >
                    <UserCircle2 size={16} />
                  </div>
                ) : (
                  <SmallUserAvatar
                    name={user?.name}
                    email={user?.email}
                    id={user?.id}
                  />
                )}

                <div className={"flex flex-col text-xs w-full min-w-0"}>
                  <span className={"text-nb-gray-200 flex items-center gap-1.5"}>
                    <TextWithTooltip
                      text={isSystemUser ? t("users.system") : user?.name || user?.id}
                      maxChars={22}
                    />
                  </span>
                  <span
                    className={
                      "text-nb-gray-400 font-light flex items-center gap-1"
                    }
                  >
                    <TextWithTooltip
                      text={isSystemUser ? "Cloink" : user?.email}
                      maxChars={22}
                    />
                  </span>
                </div>
              </div>
            );
          }}
        />
      )}
    </div>
  );
}

export function formatUsersChip(
  value: string | undefined,
  options: UserOption[],
): string | null {
  if (!value) return null;
  const user = options.find((u) => u.email === value);
  if (user?.email === "NetBird") return "Cloink";
  return user?.name || user?.email || value;
}
