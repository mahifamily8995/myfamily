"use client";

import {
  useWatch,
  type Control,
  type FieldValues,
  type Path,
  type PathValue,
  type UseFormSetValue,
} from "react-hook-form";
import { ShareControl, type Member } from "./share-control";
import type { Visibility } from "@/types/db";

type ShareValues = FieldValues & { visibility: Visibility; shared_with?: string[] };

/**
 * ShareControl wired to a react-hook-form form that has `visibility` and
 * `shared_with` fields.
 */
export function ShareField<T extends ShareValues, TContext, TOut>({
  control,
  setValue,
  members,
  currentUserId,
}: {
  control: Control<T, TContext, TOut>;
  setValue: UseFormSetValue<T>;
  members: Member[];
  currentUserId: string;
}) {
  const visibility = useWatch({ control, name: "visibility" as Path<T> }) as Visibility;
  const sharedWith = (useWatch({ control, name: "shared_with" as Path<T> }) as string[] | undefined) ?? [];
  return (
    <ShareControl
      visibility={visibility}
      sharedWith={sharedWith}
      onChange={(v) => {
        setValue("visibility" as Path<T>, v.visibility as PathValue<T, Path<T>>, { shouldDirty: true });
        setValue("shared_with" as Path<T>, v.shared_with as PathValue<T, Path<T>>, { shouldDirty: true });
      }}
      members={members}
      currentUserId={currentUserId}
    />
  );
}
