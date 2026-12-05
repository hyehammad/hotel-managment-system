import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { BrandAlert, BrandButton } from "@/components/ui/BrandPrimitives";

describe("BrandPrimitives — React Testing Library Smoke", () => {
  it("renders BrandButton, triggers onClick, and shows loading state", () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <BrandButton variant="primary" onClick={onClick}>
        Reserve Stay
      </BrandButton>
    );

    const btn = screen.getByRole("button", { name: "Reserve Stay" });
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <BrandButton variant="primary" loading>
        Reserve Stay
      </BrandButton>
    );
    expect(screen.getByRole("button", { name: "Processing..." })).toBeDisabled();
  });

  it("renders BrandAlert with role=status and title/body", () => {
    render(
      <BrandAlert tone="warning" title="Demo Notice">
        Demonstration policy only.
      </BrandAlert>
    );
    const alert = screen.getByRole("status");
    expect(alert).toHaveTextContent("Demo Notice");
    expect(alert).toHaveTextContent("Demonstration policy only.");
  });
});
