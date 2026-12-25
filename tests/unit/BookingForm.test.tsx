import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BookingForm } from "@/components/BookingForm";
import { slot } from "./fixtures";

describe("BookingForm", () => {
  it("shows validation messages for empty input and does not book", async () => {
    const onBook = jest.fn();
    render(<BookingForm slots={[slot]} onBook={onBook} />);
    await userEvent.click(screen.getByRole("button", { name: "Book appointment" }));

    expect(screen.getByText("Choose a clinic slot.")).toBeInTheDocument();
    expect(screen.getByText("Write why you need the appointment.")).toBeInTheDocument();
    expect(screen.getByLabelText("Clinic slot")).toBeInvalid();
    expect(onBook).not.toHaveBeenCalled();
  });

  it("sends the chosen slot and the trimmed reason", async () => {
    const onBook = jest.fn().mockResolvedValue(undefined);
    render(<BookingForm slots={[slot]} onBook={onBook} />);
    await userEvent.selectOptions(screen.getByLabelText("Clinic slot"), "slot-01");
    await userEvent.type(screen.getByLabelText("Reason for visit"), "  Fever since Monday ");
    await userEvent.click(screen.getByRole("button", { name: "Book appointment" }));

    expect(onBook).toHaveBeenCalledWith({ resourceId: "slot-01", reason: "Fever since Monday" });
    expect(await screen.findByText(/^Booked\./)).toBeInTheDocument();
  });

  it("shows the message returned by the API", () => {
    render(<BookingForm slots={[slot]} onBook={jest.fn()} serverError="Slot already taken" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Slot already taken");
  });
});
