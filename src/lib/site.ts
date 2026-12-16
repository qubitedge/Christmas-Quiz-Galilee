// Which website this deployment is. Set per Vercel project (baked in at build time):
//   games.galileeindia.com → unset (Christmas)    games.a2ai.info → NEXT_PUBLIC_SITE=edu
export const EDU = process.env.NEXT_PUBLIC_SITE === "edu";
