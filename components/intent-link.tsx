"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";

// A link whose page is fetched when the pointer, a finger or the keyboard
// reaches it, ahead of the click. Pages are rendered on the server for each
// visit, so a click otherwise waits for a round trip and a render. Fetching
// every link in view instead would render dozens of pages for each one read;
// in view a link fetches only the outline of its route, which costs the
// server no render and saves the click a round trip.
export function IntentLink(
  props: Omit<ComponentProps<typeof Link>, "prefetch">
) {
  const [reached, setReached] = useState(false);
  const reach = () => setReached(true);

  return (
    <Link
      {...props}
      onFocus={reach}
      onPointerEnter={reach}
      prefetch={reached ? true : null}
    />
  );
}
