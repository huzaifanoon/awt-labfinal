export type Role = "student" | "staff";

/** Resource (A) of variant 3. */
export interface ClinicSlot {
  id: string;
  clinician: string;
  department: string;
  room: string;
  about: string;
  startsAt: string;
  endsAt: string;
  available: boolean;
}

export type AppointmentStatus = "pending" | "confirmed" | "completed" | "cancelled";

/** Booking (B) of variant 3. */
export interface Appointment {
  id: string;
  reason: string;
  status: AppointmentStatus;
  createdAt: string;
  resource: ClinicSlot;
}

export interface StaffAppointment extends Appointment {
  student: string;
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface SlotPage {
  data: ClinicSlot[];
  meta: PageMeta;
}

export interface NewAppointment {
  resourceId: string;
  reason: string;
}
