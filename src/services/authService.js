/**
 * Public facade preserving all existing `authService` imports and named exports.
 * Implementation is split cleanly under `./auth/`.
 */
export {
  CUSTOMER_CURRENT_USER_KEY,
  ADMIN_CURRENT_USER_KEY,
  LOCAL_CUSTOMERS_KEY,
  LOCAL_ADMINS_KEY,
  migrateLegacyAuthStorage,
} from './auth/authStorage';

import { customerAuthService } from './auth/customerAuthService';
import { adminAuthService } from './auth/adminAuthService';

export const authService = {
  ...customerAuthService,
  ...adminAuthService,
};
