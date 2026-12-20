function usd(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

export const brand = {
  appName: 'RoundSnap',
  wordmark: 'RoundSnap',
  version: '1.0.0',
  proName: 'RoundSnap Season',
  tagline: 'Signed cards in.\nResults out.',

  freeEvents: 1,

  trial: {
    days: 7,
  },

  pricing: {
    yearly: usd(249.99),
    yearlyPerMonth: usd(20.83),
    monthly: usd(39.99),
    offerYearly: usd(179.99),
    offerPerMonth: usd(15),
  },

  legal: {
    privacyUrl: 'https://roundsnap.app/privacy.html',
    termsUrl: 'https://roundsnap.app/terms.html',
    supportEmail: 'support@roundsnap.app',
    appStoreUrl: '' as string,
  },
} as const;
