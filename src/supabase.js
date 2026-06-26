import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://xjezzyfefguomebtbtub.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_a3t0zcB68rRHxkVgMpQSgg_hwARVloE";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
