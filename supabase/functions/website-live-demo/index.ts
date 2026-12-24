import { createHandler } from "./demo.mjs";
Deno.serve(createHandler({env:(key:string)=>Deno.env.get(key)}));
