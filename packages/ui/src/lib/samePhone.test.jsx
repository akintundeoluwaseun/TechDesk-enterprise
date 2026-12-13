import React from "react";
import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import NewRepairModal from "../components/NewRepairModal";
import { ThemeProvider } from "./ThemeContext";
import { AuthProvider } from "./AuthContext";
import { SettingsProvider } from "./SettingsContext";
import { LicenseProvider } from "./LicenseContext";
import { HelpProvider } from "./HelpContext";
import { db } from "./db";
import { storage } from "@techdesk/core";

// The shop's own report: "sometimes when I enter a detail it changes
// automatically to another detail I've saved, I guess because of same
// number."
//
// It did. findOrCreateCustomer matched on the phone and handed back whoever
// already held it, so the name just typed was dropped -- and a sale was
// filed under the wrong person with nothing said. Now the shop is asked.

const show = (ui) =>
  render(
    <MemoryRouter>
      <ThemeProvider><SettingsProvider><LicenseProvider><AuthProvider><HelpProvider>
        {ui}
      </HelpProvider></AuthProvider></LicenseProvider></SettingsProvider></ThemeProvider>
    </MemoryRouter>
  );

// The fields carry a <label> beside them rather than a `for`, so reach each
// input through the label it sits under.
function fieldUnder(container, labelText) {
  const label = [...container.querySelectorAll("label")].find((l) => l.textContent === labelText);
  return label.parentElement.querySelector("input, textarea");
}

function bookRepairFor(name, phone) {
  const { container } = show(<NewRepairModal onClose={() => {}} onCompleted={() => {}} />);
  const type = (label, value) =>
    fireEvent.change(fieldUnder(container, label), { target: { value } });
  type("Customer name", name);
  type("Phone", phone);
  type("Device", "iPhone 11");
  type("Problem", "Cracked screen");
  fireEvent.click(screen.getByRole("button", { name: /^save$/i }));
}

describe("a number already saved under another name", () => {
  beforeEach(() => {
    storage.clear();
    storage.setItem(
      db.KEYS.customers,
      JSON.stringify([{ id: "c1", name: "Ade", phone: "0803 123 4567", email: "", address: "" }])
    );
  });

  it("asks instead of silently filing it under the saved customer", () => {
    bookRepairFor("Musa Ibrahim", "08031234567");
    expect(screen.getByText(/that number is already saved/i)).toBeTruthy();
    // Nothing is written while the question is on screen.
    expect(db.getRepairs()).toHaveLength(0);
    expect(db.getCustomers()).toHaveLength(1);
    expect(db.getCustomers()[0].name).toBe("Ade");
  });

  it("files it under the saved customer when that is chosen", () => {
    bookRepairFor("Musa Ibrahim", "08031234567");
    fireEvent.click(screen.getByRole("button", { name: /use Ade/i }));
    const repairs = db.getRepairs();
    expect(repairs).toHaveLength(1);
    expect(repairs[0].customerName).toBe("Ade");
    expect(repairs[0].customerId).toBe("c1");
    expect(db.getCustomers()).toHaveLength(1);
  });

  // The ticket used to show the typed name while pointing at the other
  // customer's id, so the two disagreed for ever.
  it("never shows one name while pointing at another customer", () => {
    bookRepairFor("Musa Ibrahim", "08031234567");
    fireEvent.click(screen.getByRole("button", { name: /use Ade/i }));
    const repair = db.getRepairs()[0];
    const linked = db.getCustomers().find((c) => c.id === repair.customerId);
    expect(repair.customerName).toBe(linked.name);
  });

  it("corrects the saved customer when rename is chosen", () => {
    bookRepairFor("Musa Ibrahim", "08031234567");
    fireEvent.click(screen.getByRole("button", { name: /rename to Musa Ibrahim/i }));
    expect(db.getCustomers()).toHaveLength(1);
    expect(db.getCustomers()[0].name).toBe("Musa Ibrahim");
    expect(db.getRepairs()[0].customerName).toBe("Musa Ibrahim");
  });

  it("keeps both when a separate customer is chosen", () => {
    bookRepairFor("Musa Ibrahim", "08031234567");
    fireEvent.click(screen.getByRole("button", { name: /save as a new customer/i }));
    const names = db.getCustomers().map((c) => c.name).sort();
    expect(names).toEqual(["Ade", "Musa Ibrahim"]);
    expect(db.getRepairs()[0].customerName).toBe("Musa Ibrahim");
  });

  it("writes nothing if the shop goes back to check the number", () => {
    bookRepairFor("Musa Ibrahim", "08031234567");
    fireEvent.click(screen.getByRole("button", { name: /go back and check/i }));
    expect(db.getRepairs()).toHaveLength(0);
    expect(db.getCustomers()[0].name).toBe("Ade");
  });

  it("does not ask when the name matches, and still files it once", () => {
    bookRepairFor("Ade", "0803-123-4567");
    expect(screen.queryByText(/that number is already saved/i)).toBeNull();
    expect(db.getRepairs()).toHaveLength(1);
    expect(db.getCustomers()).toHaveLength(1);
    expect(db.getRepairs()[0].customerId).toBe("c1");
  });

  it("does not ask for a number nobody has", () => {
    bookRepairFor("Musa Ibrahim", "08099998888");
    expect(screen.queryByText(/that number is already saved/i)).toBeNull();
    expect(db.getRepairs()).toHaveLength(1);
    expect(db.getCustomers()).toHaveLength(2);
  });
});
