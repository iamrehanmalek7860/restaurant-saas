"use client";

import { CircleAlert } from "lucide-react";

export default function MenuError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="menu-page"><div className="menu-empty"><CircleAlert size={25}/><b>Menu is temporarily unavailable</b><span>We could not load your restaurant menu. Try again when the connection is restored.</span><button onClick={() => reset()}>Try again</button></div></main>;
}
