"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createAppointment } from "@/lib/client";
import type { Appointment, ClinicSlot, NewAppointment } from "@/types";

export const OPTIMISTIC_PREFIX = "optimistic-";

/** Creates an appointment. It shows in the list at once and is removed again if the API refuses it. */
export function useCreateAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createAppointment,

    onMutate: async ({ resourceId, reason }: NewAppointment) => {
      // Stop running refetches, or they could overwrite the optimistic entry.
      await queryClient.cancelQueries({ queryKey: ["appointments"] });
      const previous = queryClient.getQueryData<Appointment[]>(["appointments"]);
      const resource = queryClient.getQueryData<ClinicSlot[]>(["slots"])?.find((s) => s.id === resourceId);
      if (resource) {
        const optimistic: Appointment = {
          id: `${OPTIMISTIC_PREFIX}${resourceId}`,
          reason,
          status: "pending",
          createdAt: new Date().toISOString(),
          resource,
        };
        queryClient.setQueryData<Appointment[]>(["appointments"], [optimistic, ...(previous ?? [])]);
      }
      return { previous };
    },

    onError: (_error, _input, context) => {
      queryClient.setQueryData(["appointments"], context?.previous);
    },

    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["appointments"] });
      void queryClient.invalidateQueries({ queryKey: ["slots"] });
    },
  });
}
