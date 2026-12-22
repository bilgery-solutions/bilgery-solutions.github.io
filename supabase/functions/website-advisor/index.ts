import { createHandler } from "./advisor.mjs";

// Guarded live beta. An explicit environment override is the kill switch.
// Disable the private test bypass in the public deployment.
Deno.serve(createHandler({ env: (key: string) => {
  if (key === "ADVISOR_PUBLIC_ENABLED") return Deno.env.get(key) ?? "true";
  if (key === "ADVISOR_TEST_TOKEN") return undefined;
  return Deno.env.get(key);
}}));
