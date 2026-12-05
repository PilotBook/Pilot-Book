import { createClient } from '@supabase/supabase-js';

// Expose only the browser API used by PILOT BOOK. The dependency is bundled
// into a same-origin file by the isolated diagnostic workflow.
window.supabase = { createClient };
