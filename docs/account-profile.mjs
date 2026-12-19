const NAME_KEY = 'atlas_display_name';

// This cached session is only for cosmetic labels; never use it to authorize a write.
export function storedAccountUser() {
  try {
    const session = JSON.parse(sessionStorage.getItem('atlas-sync-auth-v1'));
    return session?.user?.id && session.expires_at > Date.now() / 1000 ? session.user : null;
  } catch { return null; }
}

export function normalizeDisplayName(value) {
  const name = value.trim();
  if ([...name].length > 32 || /[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(name)) {
    throw Error('用户名最多 32 个字符，不能包含控制字符');
  }
  return name;
}

export function accountDisplayName(user) {
  const name = user?.user_metadata?.[NAME_KEY];
  if (typeof name !== 'string') return '';
  try { return normalizeDisplayName(name); } catch { return ''; }
}

export async function saveDisplayName(client, owner, name) {
  const value = normalizeDisplayName(name);
  const current = await client.auth.getUser();
  if (current?.error || current?.data?.user?.id !== owner) throw Error('登录已失效，请重新登录后再试');
  const saved = await client.auth.updateUser({data:{[NAME_KEY]:value||null}});
  if (saved?.error || saved?.data?.user?.id !== owner || accountDisplayName(saved.data.user) !== value) throw Error('未能保存用户名，请稍后重试');
  return saved.data.user;
}
