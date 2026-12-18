// Local account selection only. The cached session is never an authorization
// for Supabase; all cloud operations still require a valid server-side JWT.
export const AUTH_STORAGE_KEY = "studia-cards-auth-v1";

export function readOfflineIdentity(storage) {
  try {
    const session = JSON.parse(storage.getItem(AUTH_STORAGE_KEY) || "null");
    const user = session?.user;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user?.id || "") ||
        typeof session.access_token !== "string" || !session.access_token ||
        typeof session.refresh_token !== "string" || !session.refresh_token) return null;
    return { id: user.id, name: typeof user.user_metadata?.full_name === "string" ?
      user.user_metadata.full_name.trim().split(/\s+/)[0] : "Conta" };
  } catch { return null; }
}
