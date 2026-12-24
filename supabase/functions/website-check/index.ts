import {createHandler} from "./check.mjs";
Deno.serve(createHandler({env:(key:string)=>Deno.env.get(key)}));
