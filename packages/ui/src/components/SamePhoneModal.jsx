import React from "react";
import { UserCheck, UserCog, UserPlus } from "lucide-react";
import { useThemeTokens } from "../lib/ThemeContext";
import { useCloseOnBack } from "../lib/useCloseOnBack";

/**
 * The number typed is already on a customer, under a different name.
 *
 * This used to be decided silently: the sale was filed under whoever already
 * held the number, and the name just typed was dropped on the floor. A shop
 * ringing up Musa saw the receipt come out as Ade and had no way to know why.
 *
 * So ask, and change nothing until asked to. A wrong digit is far more common
 * than two people sharing a number, and a wrong digit must never be able to
 * rename the person who really owns it.
 *
 * `clash` is what db.customerNameClash() returned: { existing, savedName,
 * typedName }. `onPick` takes "use", "rename" or "new" -- the same words
 * db.findOrCreateCustomer() takes as onMatch.
 */
export default function SamePhoneModal({ clash, onPick, onClose }) {
  const t = useThemeTokens();
  useCloseOnBack(true, onClose);
  if (!clash) return null;

  const { existing, savedName, typedName } = clash;
  const phone = existing?.phone || "";

  const choices = [
    {
      key: "use",
      Icon: UserCheck,
      title: `Use ${savedName}`,
      body: "File this under the customer already saved. What you typed is not kept.",
    },
    {
      key: "rename",
      Icon: UserCog,
      title: `Rename to ${typedName}`,
      body: `Same customer and same history, corrected to ${typedName}.`,
    },
    {
      key: "new",
      Icon: UserPlus,
      title: "Save as a new customer",
      body: `${typedName} gets their own record, sharing the number.`,
    },
  ];

  return (
    <div className="td-overlay fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-6">
      <div
        className={`w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-6 pb-8 sm:pb-6 ${t.cardBg}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="same-phone-title"
      >
        <div className="flex items-center gap-3 mb-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${t.pillBg}`}>
            <UserCheck className={`w-5 h-5 ${t.textPrimary}`} />
          </div>
          <h2 id="same-phone-title" className={`text-lg font-bold ${t.textPrimary}`}>
            That number is already saved
          </h2>
        </div>

        <p className={`text-sm mb-5 ${t.textSecondary}`}>
          {phone ? <span className="font-semibold">{phone}</span> : "That number"} is saved as{" "}
          <span className="font-semibold">{savedName}</span>, but you typed{" "}
          <span className="font-semibold">{typedName}</span>. Which did you mean?
        </p>

        <div className="flex flex-col gap-2">
          {choices.map(({ key, Icon, title, body }) => (
            <button
              key={key}
              onClick={() => onPick(key)}
              className={`w-full text-left rounded-xl p-4 flex items-start gap-3 min-h-[44px] ${t.pillBg} active:opacity-80`}
            >
              <Icon className={`w-5 h-5 mt-0.5 shrink-0 ${t.textSecondary}`} />
              <span className="min-w-0">
                <span className={`block text-sm font-semibold ${t.textPrimary}`}>{title}</span>
                <span className={`block text-xs mt-0.5 ${t.textMuted}`}>{body}</span>
              </span>
            </button>
          ))}
        </div>

        <button
          onClick={onClose}
          className={`w-full mt-3 py-3 rounded-xl text-sm font-semibold ${t.textSecondary}`}
        >
          Go back and check the number
        </button>
      </div>
    </div>
  );
}
