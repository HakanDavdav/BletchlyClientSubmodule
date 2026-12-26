import axiosInstance from './axios'

export const paymentApi = {
  createCheckoutSession: (data) =>
    axiosInstance.post('/Payment/create-checkout-session', data),
  getGooglePlayProducts: () =>
    axiosInstance.get('/Payment/google-play/products'),
  verifyGooglePlayPurchase: (data) =>
    axiosInstance.post('/Payment/google-play/verify-purchase', data),
  getAppStoreProducts: () =>
    axiosInstance.get('/Payment/app-store/products'),
  verifyAppStorePurchase: (data) =>
    axiosInstance.post('/Payment/app-store/verify-purchase', data),
  createCustomerPortal: () =>
    axiosInstance.post('/Payment/customer-portal'),
  getSubscriptionStatus: () =>
    axiosInstance.get('/Payment/subscription-status'),
  cancelSubscription: () =>
    axiosInstance.post('/Payment/cancel-subscription'),
}
