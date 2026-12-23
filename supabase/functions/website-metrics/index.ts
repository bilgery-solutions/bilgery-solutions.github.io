import { createMetricsHandler } from "./metrics.mjs";
Deno.serve(createMetricsHandler({env:(key:string)=>Deno.env.get(key)}));
