"use client";

import { useQuery } from "@tanstack/react-query";
import { AppointmentList } from "@/components/AppointmentList";
import { BookingForm } from "@/components/BookingForm";
import { useCreateAppointment } from "@/hooks/useCreateAppointment";
import { getAllSlots } from "@/lib/client";

export function Dashboard({ initialSlotId }: { initialSlotId: string }) {
  const slots = useQuery({ queryKey: ["slots"], queryFn: getAllSlots });
  const booking = useCreateAppointment();

  return (
    <div className="mt-8 grid items-start gap-8 lg:grid-cols-[2fr_3fr]">
      <section aria-labelledby="book-heading" className="border-t-8 border-sign bg-white p-6">
        <h2 id="book-heading" className="text-xl">
          Book a slot
        </h2>
        {slots.isPending && <p className="mt-4 text-ink-soft">Loading clinic slots…</p>}
        {slots.isError && (
          <div role="alert" className="alert mt-4">
            <p>{slots.error.message}</p>
            <button type="button" className="mt-1 cursor-pointer font-bold underline" onClick={() => slots.refetch()}>
              Load slots again
            </button>
          </div>
        )}
        {slots.data && (
          <BookingForm
            slots={slots.data}
            initialSlotId={initialSlotId}
            onBook={booking.mutateAsync}
            isBooking={booking.isPending}
            serverError={booking.error?.message}
          />
        )}
      </section>
      <AppointmentList />
    </div>
  );
}
