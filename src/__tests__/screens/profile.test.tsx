import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import ChangePasswordScreen from '@/app/change-password';
import { StandardStateText } from '@/components/standard-state';
import ProfileScreen from '@/app/(tabs)/profile';
import { logout } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';
import { changePassword, getMe, updateName } from '@/lib/api/users';
import { AuthText } from '@/lib/auth-form';
import { profileFlow } from '@/lib/profile-flow';
import { endSession } from '@/lib/session';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn() },
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories cannot use imports
  useFocusEffect: (effect: () => void) => require('react').useEffect(effect, [effect]),
}));
jest.mock('@/lib/api/users', () => ({ getMe: jest.fn(), updateName: jest.fn(), changePassword: jest.fn() }));
jest.mock('@/lib/api/auth', () => ({ logout: jest.fn() }));
jest.mock('@/lib/session', () => ({
  endSession: jest.fn(),
  getSession: () => ({ refreshToken: 'refresh-1', accessToken: 'a' }),
}));

const getMeMock = jest.mocked(getMe);
const updateNameMock = jest.mocked(updateName);
const changePasswordMock = jest.mocked(changePassword);

beforeEach(() => {
  jest.clearAllMocks();
  getMeMock.mockResolvedValue({ fullName: 'Anna Petrosyan', email: 'anna.petrosyan@example.com' });
});

async function renderProfile() {
  await render(<ProfileScreen />);
  await act(async () => {});
}

describe('T-01-12 profile', () => {
  it('shows the name, the e-mail greyed and not editable, and the account list', async () => {
    await renderProfile();
    expect(screen.getByTestId('Full name input').props.value).toBe('Anna Petrosyan');
    const email = screen.getByTestId('E-mail input');
    expect(email.props.value).toBe('anna.petrosyan@example.com');
    expect(email.props.editable).toBe(false);
    expect(screen.getByText('Change password')).toBeTruthy();
    expect(screen.getByText('Log out')).toBeTruthy();
  });

  it('"Save" with a new name → sent trimmed, "Name saved."', async () => {
    updateNameMock.mockResolvedValueOnce({ fullName: 'Anna Hakobyan', email: 'anna.petrosyan@example.com' });
    await renderProfile();
    await fireEvent.changeText(screen.getByTestId('Full name input'), ' Anna Hakobyan ');
    await fireEvent.press(screen.getByText('Save'));
    expect(updateNameMock).toHaveBeenCalledWith('Anna Hakobyan');
    expect(screen.getByText('Name saved.')).toBeTruthy();
  });

  it('"Save" with an empty name or only spaces → "Enter your full name.", nothing sent', async () => {
    await renderProfile();
    await fireEvent.changeText(screen.getByTestId('Full name input'), '   ');
    await fireEvent.press(screen.getByText('Save'));
    expect(screen.getByText(AuthText.fullNameEmpty)).toBeTruthy();
    expect(updateNameMock).not.toHaveBeenCalled();
  });

  it('"Change password" opens its screen; "Log out" logs out at once and ends the login', async () => {
    await renderProfile();
    await fireEvent.press(screen.getByText('Change password'));
    expect(router.push).toHaveBeenCalledWith('/change-password');
    await fireEvent.press(screen.getByText('Log out'));
    expect(logout).toHaveBeenCalledWith('refresh-1');
    expect(endSession).toHaveBeenCalled();
  });

  it('logout that cannot reach the server still ends the login on the phone', async () => {
    jest.mocked(logout).mockRejectedValueOnce(new ApiError(0, 'NETWORK'));
    await renderProfile();
    await fireEvent.press(screen.getByText('Log out'));
    expect(endSession).toHaveBeenCalled();
  });

  it('the server refuses the name (400 VALIDATION_FAILED on fullName) → "Enter your full name."', async () => {
    updateNameMock.mockRejectedValueOnce(new ApiError(400, 'VALIDATION_FAILED', [{ field: 'fullName' }]));
    await renderProfile();
    await fireEvent.changeText(screen.getByTestId('Full name input'), 'Anna');
    await fireEvent.press(screen.getByText('Save'));
    expect(screen.getByText(AuthText.fullNameEmpty)).toBeTruthy();
    expect(screen.queryByText('Name saved.')).toBeNull();
  });

  it('"Full name" stops at 255 characters', async () => {
    await renderProfile();
    expect(screen.getByTestId('Full name input').props.maxLength).toBe(255);
  });

  it.each([
    ['403 FORBIDDEN', new ApiError(403, 'FORBIDDEN')],
    ['429 TOO_MANY_REQUESTS', new ApiError(429, 'TOO_MANY_REQUESTS')],
  ])('saving the name refused with %s → the standard error', async (_, error) => {
    updateNameMock.mockRejectedValueOnce(error);
    await renderProfile();
    await fireEvent.changeText(screen.getByTestId('Full name input'), 'Anna');
    await fireEvent.press(screen.getByText('Save'));
    expect(screen.getByText(StandardStateText.failed)).toBeTruthy();
  });

  it('"Password changed." is shown after the change-password screen saved', async () => {
    profileFlow.markPasswordChanged();
    await renderProfile();
    expect(screen.getByText('Password changed.')).toBeTruthy();
  });
});

describe('T-01-12 change password', () => {
  const fill = async (current: string, next: string) => {
    await fireEvent.changeText(screen.getByTestId('Current password input'), current);
    await fireEvent.changeText(screen.getByTestId('New password input'), next);
  };
  const save = () => fireEvent.press(screen.getByText('Save password'));

  beforeEach(async () => {
    await render(<ChangePasswordScreen />);
  });

  it('empty fields → each its text, nothing sent', async () => {
    await save();
    expect(screen.getByText('Enter your current password.')).toBeTruthy();
    expect(screen.getByText('Enter a new password.')).toBeTruthy();
    expect(changePasswordMock).not.toHaveBeenCalled();
  });

  it('7 characters → "The password must have at least 8 characters."', async () => {
    await fill('password123', '1234567');
    await save();
    expect(screen.getByText(AuthText.passwordShort)).toBeTruthy();
    expect(changePasswordMock).not.toHaveBeenCalled();
  });

  it('a wrong current password → "Wrong current password." on the same screen', async () => {
    changePasswordMock.mockRejectedValueOnce(new ApiError(400, 'CURRENT_PASSWORD_WRONG'));
    await fill('wrong-pass', 'newpassword1');
    await save();
    expect(screen.getByText('Wrong current password.')).toBeTruthy();
    expect(router.back).not.toHaveBeenCalled();
  });

  it('both password fields stop at 128 characters', () => {
    expect(screen.getByTestId('Current password input').props.maxLength).toBe(128);
    expect(screen.getByTestId('New password input').props.maxLength).toBe(128);
  });

  it.each([
    ['429 PASSWORD_ATTEMPTS_PAUSED (the pause after 10 wrong passwords)', new ApiError(429, 'PASSWORD_ATTEMPTS_PAUSED', { retryAfterSeconds: 900 }, 900)],
    ['429 TOO_MANY_REQUESTS', new ApiError(429, 'TOO_MANY_REQUESTS')],
    ['400 VALIDATION_FAILED on another field', new ApiError(400, 'VALIDATION_FAILED', [{ field: 'currentPassword' }])],
  ])('refused with %s → the standard error, not logged out', async (_, error) => {
    changePasswordMock.mockRejectedValueOnce(error);
    await fill('password123', 'newpassword1');
    await save();
    expect(screen.getByText(StandardStateText.failed)).toBeTruthy();
    expect(router.back).not.toHaveBeenCalled();
    expect(endSession).not.toHaveBeenCalled();
  });

  it('the server refuses a short new password (400 VALIDATION_FAILED on newPassword) → its text', async () => {
    changePasswordMock.mockRejectedValueOnce(new ApiError(400, 'VALIDATION_FAILED', [{ field: 'newPassword' }]));
    await fill('password123', 'newpassword1');
    await save();
    expect(screen.getByText(AuthText.passwordShort)).toBeTruthy();
  });

  it('saved → back to the profile with "Password changed."; the same password is accepted', async () => {
    changePasswordMock.mockResolvedValueOnce(undefined);
    await fill('password123', 'password123');
    await save();
    expect(changePasswordMock).toHaveBeenCalledWith({ currentPassword: 'password123', newPassword: 'password123' });
    expect(router.back).toHaveBeenCalled();
    expect(profileFlow.takePasswordChanged()).toBe(true);
  });
});
