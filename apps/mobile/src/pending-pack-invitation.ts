import { secureSessionStorage } from "./secure-storage";

const pendingInvitationKey = "walkies.pending-pack-invitation";

export const pendingPackInvitationStorage = {
  get(): Promise<string | null> {
    return secureSessionStorage.getItem(pendingInvitationKey);
  },
  set(code: string): Promise<void> {
    return secureSessionStorage.setItem(pendingInvitationKey, code);
  },
  clear(): Promise<void> {
    return secureSessionStorage.removeItem(pendingInvitationKey);
  },
};