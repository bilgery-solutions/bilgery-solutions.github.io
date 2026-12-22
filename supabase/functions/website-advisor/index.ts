import { createHandler } from "./advisor.mjs";
Deno.serve(createHandler({env: (key: string) => Deno.env.get(key)}));
