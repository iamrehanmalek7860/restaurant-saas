"use client";

import { ErrorState } from "@/components/dashboard";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) { return <ErrorState retry={reset} />; }
