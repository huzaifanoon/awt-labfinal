import { render, screen } from "@testing-library/react";
import { ResourceCard } from "@/components/ResourceCard";
import { slot } from "./fixtures";

describe("ResourceCard", () => {
  it("shows an open slot with its time in Pakistan and a link to the detail page", () => {
    render(<ResourceCard slot={slot} />);
    expect(screen.getByText("Open")).toBeInTheDocument();
    expect(screen.queryByText("Taken")).not.toBeInTheDocument();
    expect(screen.getByText("09:00")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Dr. Ayesha Rahman" })).toHaveAttribute("href", "/resources/slot-01");
  });

  it("shows when a slot is taken", () => {
    render(<ResourceCard slot={{ ...slot, available: false }} />);
    expect(screen.getByText("Taken")).toBeInTheDocument();
    expect(screen.queryByText("Open")).not.toBeInTheDocument();
  });
});
