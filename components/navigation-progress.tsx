"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

// A navigation that never changes the address (a file that downloads, a
// request that fails) must not leave the bar on the screen.
const GIVE_UP_AFTER_MS = 10_000;

// The address a click on a link will open in this tab, or null when the click
// leaves the page where it is: another site, a new tab, a download, the
// current address.
function destinationOf(event: MouseEvent) {
  if (
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    !(event.target instanceof Element)
  ) {
    return null;
  }
  const anchor = event.target.closest("a[href]");
  if (
    !(anchor instanceof HTMLAnchorElement) ||
    (anchor.target && anchor.target !== "_self") ||
    anchor.hasAttribute("download")
  ) {
    return null;
  }
  const url = new URL(anchor.href);
  const samePage =
    url.pathname === window.location.pathname &&
    url.search === window.location.search;
  return url.origin === window.location.origin && !samePage ? url : null;
}

// Pages are rendered on the server for each visit, so between a click and the
// next page nothing on the screen changes. This bar shows at once that the
// click was taken.
export function NavigationProgress() {
  const address = `${usePathname()}?${useSearchParams()}`;
  // The address the visitor was at when they clicked. The bar shows until the
  // address is another one.
  const [leaving, setLeaving] = useState<string | null>(null);

  useEffect(() => {
    let giveUp: number | undefined;
    const onClick = (event: MouseEvent) => {
      if (!destinationOf(event)) {
        return;
      }
      setLeaving(
        `${window.location.pathname}?${window.location.search.slice(1)}`
      );
      window.clearTimeout(giveUp);
      giveUp = window.setTimeout(() => setLeaving(null), GIVE_UP_AFTER_MS);
    };
    // In the capture phase: the link's own handler cancels the event's default
    // action before the event reaches the document.
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.clearTimeout(giveUp);
    };
  }, []);

  // When the request that fetches a page ahead of the click fails after the
  // click, the router (Next 16.1) opens the address with nothing on it and
  // does not ask again. Every page has a main element; without one, load the
  // page anew. A fresh load starts with no click, so this cannot repeat.
  useEffect(() => {
    if (
      leaving !== null &&
      leaving !== address &&
      !document.querySelector("main")
    ) {
      window.location.reload();
    }
  }, [address, leaving]);

  if (leaving !== address) {
    return null;
  }
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-60 h-0.5 origin-left animate-navigation-progress bg-brand"
      data-navigating
    />
  );
}
