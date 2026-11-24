import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import NewPasswordScreen from '@/app/forgot-password/new-password';
import { setNewPassword } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';
import { AuthText } from '@/lib/auth-form';
import { passwordResetFlow } from '@/lib/password-reset-flow';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() } }));
jest.mock('@/lib/api/auth', () => ({ setNewPassword: jest.fn() }));

const saveMock = jest.mocked(setNewPassword);

beforeEach(async () => {
  saveMock.mockReset();
  passwordResetFlow.setEmail('anna@example.com');
  passwordResetFlow.setCode('123456');
  await render(<NewPasswordScreen />);
});

const tapSave = () => fireEvent.press(screen.getByText('Save password'));

describe('T-00-11 new password step', () => {
  it('empty and short passwords → their texts, nothing sent', async () => {
    await tapSave();
    expect(screen.getByText(AuthText.passwordEmpty)).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('New password input'), '1234567');
    await tapSave();
    expect(screen.getByText(AuthText.passwordShort)).toBeTruthy();
    expect(saveMock).not.toHaveBeenCalled();
  });

  it('sends the e-mail and the same checked code; then "Password changed" (not logged in)', async () => {
    saveMock.mockResolvedValueOnce(undefined);
    await fireEvent.changeText(screen.getByTestId('New password input'), 'newpassword1');
    await tapSave();
    expect(saveMock).toHaveBeenCalledWith({ email: 'anna@example.com', code: '123456', newPassword: 'newpassword1' });
    expect(router.replace).toHaveBeenCalledWith('/forgot-password/done');
    expect(passwordResetFlow.get()).toEqual({ email: '', code: '' });
  });

  it('CODE_NO_LONGER_VALID → back to the code step, which shows the text (F-00 BR-22)', async () => {
    saveMock.mockRejectedValueOnce(new ApiError(400, 'CODE_NO_LONGER_VALID'));
    await fireEvent.changeText(screen.getByTestId('New password input'), 'newpassword1');
    await tapSave();
    expect(router.back).toHaveBeenCalled();
    expect(passwordResetFlow.takeCodeExpired()).toBe(true);
    expect(AuthText.codeNoLongerValid).toBe('This code no longer works. Send a new code.');
  });
});
