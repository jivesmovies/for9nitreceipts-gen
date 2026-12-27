import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { DEFAULT_PLATFORMS } from '@/lib/platform-access';

// Reads the signed-in user's own platform access so the UI can mark what is usable.
// A missing override row means the default platforms; an empty row means nothing.
export function usePlatformAccess() {
  const [allowed, setAllowed] = useState<string[]>([...DEFAULT_PLATFORMS]);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (uid: string | null) => {
    if (!uid) {
      setAllowed([...DEFAULT_PLATFORMS]);
      setLoading(false);
      return;
    }
    const { data, error } = await supabase
      .from('user_platform_access')
      .select('platforms')
      .eq('user_id', uid)
      .maybeSingle();
    if (!error && data) setAllowed(data.platforms ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    const apply = (uid: string | null) => {
      if (!active) return;
      setUserId(uid);
      load(uid);
    };
    supabase.auth.getSession().then(({ data: { session } }) => apply(session?.user.id ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => apply(session?.user.id ?? null));
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [load]);

  // Admin changes land immediately without a reload.
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`platform-access-${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'user_platform_access', filter: `user_id=eq.${userId}` },
        () => load(userId),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, load]);

  const isAllowed = useCallback((platform: string) => allowed.includes(platform), [allowed]);

  return { allowed, loading, isAllowed };
}
