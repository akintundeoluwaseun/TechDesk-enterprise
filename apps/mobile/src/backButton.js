// Android's back button and back gesture, answered properly.
//
// Capacitor's default, when nothing claims the back button, is the WebView's
// own: go back in this page's history, and if there is none, close the app.
// That is right for a web page and wrong for a shop. Three ways it bit:
//
//   - Tap back to put something away -- the assistant, a sheet -- and the
//     whole app closed, mid-sale. Overlays now push a history entry of their
//     own (see ui/lib/useCloseOnBack), so there IS something to go back to
//     and this hands it straight to the WebView. That half is fixed there.
//
//   - Tap back once too often on the first screen and the app is gone. No
//     warning, no second chance. A till that closes on one stray swipe is a
//     till the shop stops trusting, and an accidental exit in the middle of
//     ringing somebody up costs the sale in progress.
//
//   - And the one this file used to get wrong: history exhausted on a page
//     that is NOT the first screen -- an app restored onto a deep route, or
//     history spent unwinding overlays -- and it offered to close the app
//     from the middle of Reports. Only home can close the app now. Anywhere
//     else with nothing behind it goes home instead.
//
// The decision itself is in @techdesk/ui/backDecision, where it can be
// tested without a phone. This file reads the real state and carries the
// answer out, and nothing more.
import { App } from "@capacitor/app";
import { toast } from "@techdesk/ui/toast";
import { decideBack } from "@techdesk/ui/backDecision";

// How long "again" lasts. Long enough to read the line and press again,
// short enough that a stray press minutes later is not taken as the answer.
const AGAIN_MS = 2000;

export function wireBackButton() {
  let armed = false;
  let timer = null;

  function disarm() {
    clearTimeout(timer);
    armed = false;
  }

  App.addListener("backButton", ({ canGoBack }) => {
    const action = decideBack({
      canGoBack,
      hash: window.location.hash,
      // useCloseOnBack marks its own history entry, so an overlay being open
      // is a fact about history rather than something this file has to be
      // told by every component that can open one.
      hasOverlay: window.history.state?.techdeskOverlay === true,
      armed,
    });

    if (action !== "arm") disarm();

    switch (action) {
      case "overlay":
      case "back":
        window.history.back();
        return;
      case "home":
        window.location.hash = "#/";
        return;
      case "exit":
        App.exitApp();
        return;
      default:
        armed = true;
        toast({ title: "Exit app?", message: "Press back again to close TechDesk.", tone: "info" }, AGAIN_MS);
        timer = setTimeout(() => {
          armed = false;
        }, AGAIN_MS);
    }
  });
}
