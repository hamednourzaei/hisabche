// Shared by the Workspace 360 tabs.

/** The five user actions the sheet may ask a second factor for. */
export type UserAction =
  'suspend' | 'reactivate' | 'revoke_sessions' | 'reset_mfa' | 'force_signout'
