"use client";

import { useState, type FormEvent } from "react";
import { formatDay, formatTime } from "@/lib/format";
import type { ClinicSlot, NewAppointment } from "@/types";

interface Props {
  slots: ClinicSlot[];
  initialSlotId?: string;
  onBook: (input: NewAppointment) => Promise<unknown>;
  isBooking?: boolean;
  /** Message returned by the API, for example when the slot is already taken (409). */
  serverError?: string;
}

const MIN_REASON = 5;
const MAX_REASON = 200;

const slotLabel = (s: ClinicSlot) =>
  `${formatDay(s.startsAt)}, ${formatTime(s.startsAt)}: ${s.clinician} (${s.department})`;

export function BookingForm({ slots, initialSlotId = "", onBook, isBooking = false, serverError }: Props) {
  const [resourceId, setResourceId] = useState(slots.some((s) => s.id === initialSlotId) ? initialSlotId : "");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<Partial<NewAppointment>>({});
  const [booked, setBooked] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const input = { resourceId, reason: reason.trim() };
    const found: Partial<NewAppointment> = {};
    if (!input.resourceId) found.resourceId = "Choose a clinic slot.";
    if (!input.reason) found.reason = "Write why you need the appointment.";
    else if (input.reason.length < MIN_REASON) found.reason = `Write at least ${MIN_REASON} characters.`;
    setErrors(found);
    setBooked(false);
    if (Object.keys(found).length > 0) return;

    try {
      await onBook(input);
      setResourceId("");
      setReason("");
      setBooked(true);
    } catch {
      // The message arrives through serverError. The input stays, so the student can correct it.
    }
  }

  const open = slots.filter((s) => s.available);
  const taken = slots.filter((s) => !s.available);
  const option = (s: ClinicSlot) => (
    <option key={s.id} value={s.id}>
      {slotLabel(s)}
    </option>
  );

  return (
    <form noValidate onSubmit={onSubmit} className="mt-5 grid gap-5">
      <div>
        <label htmlFor="resourceId" className="mb-1.5 block font-bold">
          Clinic slot
        </label>
        <select
          id="resourceId"
          value={resourceId}
          onChange={(e) => setResourceId(e.target.value)}
          aria-invalid={Boolean(errors.resourceId)}
          aria-describedby={errors.resourceId ? "resourceId-error" : undefined}
          className="field"
        >
          <option value="">Choose a slot</option>
          <optgroup label="Open">{open.map(option)}</optgroup>
          {/* Still selectable: this list may be out of date, and the API has the final say. */}
          {taken.length > 0 && <optgroup label="Taken when last checked">{taken.map(option)}</optgroup>}
        </select>
        {errors.resourceId && (
          <p id="resourceId-error" className="mt-1.5 font-semibold text-alert">
            {errors.resourceId}
          </p>
        )}
      </div>
      <div>
        <label htmlFor="reason" className="mb-1.5 block font-bold">
          Reason for visit
        </label>
        <textarea
          id="reason"
          rows={3}
          maxLength={MAX_REASON}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          aria-invalid={Boolean(errors.reason)}
          aria-describedby={errors.reason ? "reason-error" : undefined}
          className="field"
        />
        {errors.reason && (
          <p id="reason-error" className="mt-1.5 font-semibold text-alert">
            {errors.reason}
          </p>
        )}
      </div>
      {serverError && !isBooking && (
        <div role="alert" className="alert">
          <p className="font-bold">Your appointment was not booked.</p>
          <p>{serverError}</p>
        </div>
      )}
      <button className="btn" disabled={isBooking}>
        {isBooking ? "Booking…" : "Book appointment"}
      </button>
      <p role="status" className="font-semibold text-open empty:hidden">
        {booked && "Booked. The clinic will confirm it soon."}
      </p>
    </form>
  );
}
