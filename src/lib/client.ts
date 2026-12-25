import type { Appointment, NewAppointment, SlotPage } from "@/types";

export class RequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "RequestError";
  }
}

/** Browser-side call to this app's own Route Handlers. */
export async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { ...init, headers: { "content-type": "application/json" } });
  } catch {
    throw new RequestError(0, "No connection. Check your internet and try again.");
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new RequestError(response.status, body?.message ?? "Something went wrong. Please try again.");
  }
  return body as T;
}

export const getMyAppointments = () =>
  request<{ data: Appointment[] }>("/api/bookings").then((r) => r.data);

export const getAllSlots = () => request<SlotPage>("/api/resources?limit=100").then((r) => r.data);

export const createAppointment = (input: NewAppointment) =>
  request<{ data: Appointment }>("/api/bookings", { method: "POST", body: JSON.stringify(input) }).then((r) => r.data);
