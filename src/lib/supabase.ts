import { createClient } from "@supabase/supabase-js";

// Browser-safe publishable key only. All privileged rules live in Postgres functions.
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
);

/** Admin-uploaded backdrop in Supabase Storage: edu/default for every subject, edu/<slug> for one subject. */
export const bgUrl = (slug: string, v = "") =>
  `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/backgrounds/edu/${slug}${v && `?v=${v}`}`;
