"use client";

import dynamic from "next/dynamic";

// The session token and the chosen language live in the browser, so the app renders there only:
// a server render would show the signed-out, French page first and then swap it.
export const ClientApp = dynamic(() => import("./Providers").then((module) => module.Providers), { ssr: false });
