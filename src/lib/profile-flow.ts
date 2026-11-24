/**
 * "Password changed." is shown on the profile after the change-password screen closes (T-01-12).
 * The flag is taken once, when the profile comes back into view.
 */
let passwordChanged = false;

export const profileFlow = {
  markPasswordChanged: () => {
    passwordChanged = true;
  },
  takePasswordChanged: () => {
    const value = passwordChanged;
    passwordChanged = false;
    return value;
  },
};
