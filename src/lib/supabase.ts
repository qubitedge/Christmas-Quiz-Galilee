import { createClient } from "@supabase/supabase-js";

// Browser-safe publishable key only. All privileged rules live in Postgres functions.
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
);
