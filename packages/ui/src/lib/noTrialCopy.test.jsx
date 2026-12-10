import React from "react";
import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import MobileAppBar from "../components/MobileAppBar";
import ActivationModal from "../components/ActivationModal";
import { ThemeProvider } from "./ThemeContext";
import { AuthProvider } from "./AuthContext";
import { SettingsProvider } from "./SettingsContext";
import { LicenseProvider } from "./LicenseContext";
import { HelpProvider } from "./HelpContext";

// The three screens a shop looks at all day do not talk about expiry.
//
// This began as "TechDesk has no trial", when the countdown had been taken
// out and the words had not, and shops on a free product that never stopped
// were still being asked "trial still running?". The trial is BACK now -- the
// desktop app is seven days and then a lock (access.js) -- so the blanket
// claim no longer holds and this file no longer makes it.
//
// What it still guarantees is where the subject is allowed to come up. A
// countdown belongs in the banner and on the lock screen, which are about
// exactly that and are tested in components/planGate.test.jsx. It does not
// belong in the sidebar, the phone app bar or the upgrade screen, which a
// shop reads while serving a customer: a number ticking down in the corner
// of the till all day is not a prompt to buy, it is a reason to start
// looking for something else.
//
// So this reads the RENDERED screens rather than the source. The bookkeeping
// may say "trial" all it likes, as long as it is not said here.

function mount(node) {
  return render(
    <MemoryRouter>
      <ThemeProvider><SettingsProvider><LicenseProvider><AuthProvider><HelpProvider>
        {node}
      </HelpProvider></AuthProvider></LicenseProvider></SettingsProvider></ThemeProvider>
    </MemoryRouter>
  );
}

describe("where a shop is told about expiry", () => {
  const screens = [
    ["the sidebar", <Sidebar onOpenActivation={() => {}} />],
    ["the phone app bar", <MobileAppBar onOpenActivation={() => {}} />],
    ["the upgrade screen", <ActivationModal onClose={() => {}} />],
  ];

  for (const [name, node] of screens) {
    it(`${name} never says trial`, () => {
      const { container, unmount } = mount(node);
      const text = container.textContent || "";
      const said = [...text.matchAll(/trial/gi)].map(
        (m) => text.slice(Math.max(0, m.index - 30), m.index + 30).trim()
      );
      expect(said).toEqual([]);
      unmount();
    });
  }

  it("catches it when the word does come back", () => {
    const { container } = mount(<p>Your 7-day trial has ended</p>);
    expect(/trial/i.test(container.textContent)).toBe(true);
  });
});
