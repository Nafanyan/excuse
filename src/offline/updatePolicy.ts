/** A new app version reloads the page; never do that on stage. */
export const shouldApplyUpdateNow = (hash: string) => !hash.startsWith('#/concert');
