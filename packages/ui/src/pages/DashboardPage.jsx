import React, { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import MobileToday from "../mobile/MobileToday";
import DeskToday from "../desktop/DeskToday";
import { useAuth } from "../lib/AuthContext";
import { useIsPhone } from "../lib/useIsPhone";
import { useSettings } from "../lib/SettingsContext";
import { db } from "../lib/db";

export default function DashboardPage() {
  // Which shell this is. Not a CSS class: the two trees would both be
  // in the DOM, with two of every input id and every heading.
  const phone = useIsPhone();
  const { settings } = useSettings();
  const labels = settings.labels;
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();

  const { sales, repairs, inventory } = useMemo(
    () => ({ sales: db.getSales(), repairs: db.getRepairs(), inventory: db.getInventory() }),
    []
  );

  // A phone gets its own screen, not this one at 390px; a desktop gets
  // its own too. Today asks one question and answers it (mobile/
  // MobileToday.jsx); the desktop board says what the day did and what
  // is waiting on somebody (desktop/DeskToday.jsx). Neither is the other
  // one's layout at a different width.
  return (
    <>
      {phone && <MobileToday />}
      {!phone && (
        <DeskToday
          sales={sales}
          repairs={repairs}
          inventory={inventory}
          labels={labels}
          userName={user?.name}
          canSeeMoney={isAdmin}
          onGo={(path) => navigate(path)}
        />
      )}
    </>
  );
}
