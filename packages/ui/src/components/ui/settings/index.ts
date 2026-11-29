export { SettingsPage } from './settings-page'
export { AccountSecuritySection } from './account-security-section'

// Exported separately so the app-shell (Windows / Android) settings page mounts
// the real sections instead of growing second copies. Both depend only on
// shared hooks and on host adapters the shell registers at start-up (the
// receipt printer host, the camera scanner).
export { BusinessStampSection } from './settings-page'
export { HardwareSection } from './hardware-section'
export { WorkplaceTimeZoneSection } from './workplace-time-zone-section'
export { BookCurrencySection } from './book-currency-section'
export { IndustryProfileSection } from './industry-profile-section'
export { CreditLimitModeSection } from './credit-limit-mode-section'
export {
  InfrastructureTogglesPanel,
  type InfrastructureTogglesPanelProps,
} from './infrastructure-toggles-panel'
