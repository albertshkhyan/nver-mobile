/**
 * The e-mail and the checked code of "Forgot password" (T-00-11), kept in memory between its
 * steps: the new password is sent with the same code that was checked on the code step.
 * Never stored on the phone and never logged.
 */
let flow: { email: string; code: string } = { email: '', code: '' };
let codeExpired = false;

export const passwordResetFlow = {
  get: () => flow,
  setEmail: (email: string) => {
    flow = { email, code: '' };
  },
  setCode: (code: string) => {
    flow = { ...flow, code };
  },
  clear: () => {
    flow = { email: '', code: '' };
  },
  /** F-00 BR-22: the code stopped working when the new password was sent. */
  markCodeExpired: () => {
    codeExpired = true;
  },
  takeCodeExpired: () => {
    const value = codeExpired;
    codeExpired = false;
    return value;
  },
};
