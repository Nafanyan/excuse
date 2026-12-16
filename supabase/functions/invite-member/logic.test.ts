import { vi } from 'vitest';
import { handleInvite, type InviteDeps } from './logic';

const deps = (isAdmin: boolean): InviteDeps => ({
  callerIsAdmin: vi.fn().mockResolvedValue(isAdmin),
  invite: vi.fn().mockResolvedValue({ userId: 'new-id' }),
  redirectTo: 'https://band.example/excuse/#/set-password',
});

test('rejects a non-admin caller with 403', async () => {
  const d = deps(false);
  const res = await handleInvite({ email: 'a@b.ru', displayName: 'Петя' }, d);
  expect(res.status).toBe(403);
  expect(d.invite).not.toHaveBeenCalled();
});

test('rejects an invalid email with 400', async () => {
  const res = await handleInvite({ email: 'not-an-email', displayName: 'Петя' }, deps(true));
  expect(res.status).toBe(400);
});

test('invites by email for an admin and returns the new user id', async () => {
  const d = deps(true);
  const res = await handleInvite({ email: ' A@B.ru ', displayName: 'Петя' }, d);
  expect(res).toEqual({ status: 200, body: { userId: 'new-id' } });
  expect(d.invite).toHaveBeenCalledWith('a@b.ru', 'Петя', 'https://band.example/excuse/#/set-password');
});

import { handleRemove, type RemoveDeps } from './logic';

const removeDeps = (isAdmin: boolean, callerId = 'admin-id'): RemoveDeps => ({
  callerIsAdmin: vi.fn().mockResolvedValue(isAdmin),
  callerId,
  disableUser: vi.fn().mockResolvedValue(undefined),
});

test('remove rejects a non-admin with 403', async () => {
  const d = removeDeps(false);
  expect((await handleRemove({ userId: 'x' }, d)).status).toBe(403);
  expect(d.disableUser).not.toHaveBeenCalled();
});

test('admin cannot remove themselves', async () => {
  const d = removeDeps(true);
  expect((await handleRemove({ userId: 'admin-id' }, d)).status).toBe(400);
});

test('admin disables a member account (keeps their songs)', async () => {
  const d = removeDeps(true);
  expect((await handleRemove({ userId: 'member-id' }, d)).status).toBe(200);
  expect(d.disableUser).toHaveBeenCalledWith('member-id');
});
