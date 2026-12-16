export interface InviteDeps {
  callerIsAdmin: () => Promise<boolean>;
  invite: (email: string, displayName: string, redirectTo: string) => Promise<{ userId: string }>;
  redirectTo: string;
}

export interface InviteResult { status: number; body: unknown }

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function handleInvite(input: { email?: string; displayName?: string }, deps: InviteDeps): Promise<InviteResult> {
  if (!(await deps.callerIsAdmin())) return { status: 403, body: { error: 'Только админ может добавлять участников' } };
  const email = (input.email ?? '').trim().toLowerCase();
  if (!EMAIL.test(email)) return { status: 400, body: { error: 'Некорректная почта' } };
  const displayName = (input.displayName ?? '').trim();
  const { userId } = await deps.invite(email, displayName, deps.redirectTo);
  return { status: 200, body: { userId } };
}

export interface RemoveDeps {
  callerIsAdmin: () => Promise<boolean>;
  callerId: string;
  /** Blocks sign-in for good; the profile and the songs they added stay. */
  disableUser: (userId: string) => Promise<void>;
}

export async function handleRemove(input: { userId?: string }, deps: RemoveDeps): Promise<InviteResult> {
  if (!(await deps.callerIsAdmin())) return { status: 403, body: { error: 'Только админ может убирать участников' } };
  if (!input.userId) return { status: 400, body: { error: 'Не указан участник' } };
  if (input.userId === deps.callerId) return { status: 400, body: { error: 'Нельзя убрать самого себя' } };
  await deps.disableUser(input.userId);
  return { status: 200, body: { ok: true } };
}
