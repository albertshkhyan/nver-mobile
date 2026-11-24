import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import LoginScreen from '@/app/login';
import { FAILED_STATE_MS } from '@/hooks/use-request';
import { login } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';
import { AuthText } from '@/lib/auth-form';
import { StandardStateText } from '@/components/standard-state';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() } }));
jest.mock('@/lib/api/auth', () => ({ login: jest.fn() }));
jest.mock('@/lib/session', () => ({ startSession: jest.fn() }));

const loginMock = jest.mocked(login);

async function fill(email: string, password: string) {
  await fireEvent.changeText(screen.getByTestId('E-mail input'), email);
  await fireEvent.changeText(screen.getByTestId('Password input'), password);
}
const tapLogIn = () => fireEvent.press(screen.getAllByText('Log in')[1]);

beforeEach(async () => {
  jest.useFakeTimers();
  loginMock.mockReset();
  await render(<LoginScreen />);
});
afterEach(() => {
  jest.useRealTimers();
});

describe('T-00-10 login — field texts', () => {
  it('both fields empty → both texts, nothing sent', async () => {
    await tapLogIn();
    expect(screen.getByText(AuthText.emailEmpty)).toBeTruthy();
    expect(screen.getByText(AuthText.passwordLoginEmpty)).toBeTruthy();
    expect(loginMock).not.toHaveBeenCalled();
  });

  it('an e-mail in a wrong form → its text under the field, the form stays (F-00 BR-25)', async () => {
    await fill('anna.petrosyan@', 'password123');
    await tapLogIn();
    expect(screen.getByText(AuthText.emailInvalid)).toBeTruthy();
    expect(screen.getByTestId('E-mail input').props.value).toBe('anna.petrosyan@');
    expect(loginMock).not.toHaveBeenCalled();
  });

  it('editing a field clears its text', async () => {
    await tapLogIn();
    await fireEvent.changeText(screen.getByTestId('E-mail input'), 'a');
    expect(screen.queryByText(AuthText.emailEmpty)).toBeNull();
    expect(screen.getByText(AuthText.passwordLoginEmpty)).toBeTruthy();
  });
});

describe('T-00-10 login — server answers', () => {
  it('INVALID_CREDENTIALS → one generic text under the password', async () => {
    loginMock.mockRejectedValueOnce(new ApiError(401, 'INVALID_CREDENTIALS'));
    await fill('anna@example.com', 'wrong-pass');
    await tapLogIn();
    expect(screen.getByText(AuthText.wrongCredentials)).toBeTruthy();
  });

  it('VALIDATION_FAILED for the e-mail → the text under the e-mail, not the error state', async () => {
    loginMock.mockRejectedValueOnce(new ApiError(400, 'VALIDATION_FAILED', [{ field: 'email' }]));
    await fill('anna@example.com', 'password123');
    await tapLogIn();
    expect(screen.getByText(AuthText.emailInvalid)).toBeTruthy();
    expect(screen.queryByText(StandardStateText.failed)).toBeNull();
  });

  it('EMAIL_NOT_VERIFIED → the code screen with the e-mail entered', async () => {
    loginMock.mockRejectedValueOnce(new ApiError(403, 'EMAIL_NOT_VERIFIED'));
    await fill(' anna@example.com ', 'password123');
    await tapLogIn();
    expect(router.push).toHaveBeenCalledWith({ pathname: '/verify', params: { email: 'anna@example.com' } });
  });

  it.each([
    ['429', new ApiError(429, 'TOO_MANY_REQUESTS')],
    ['500', new ApiError(500, 'INTERNAL_SERVER_ERROR')],
    ['network failure', new ApiError(0, 'NETWORK')],
    ['timeout', new ApiError(0, 'TIMEOUT')],
  ])('%s → the standard error state, then the form returns with its values', async (_, error) => {
    loginMock.mockRejectedValueOnce(error);
    await fill('anna@example.com', 'password123');
    await tapLogIn();
    expect(screen.getByText(StandardStateText.failed)).toBeTruthy();
    expect(screen.queryByTestId('E-mail input')).toBeNull();

    await act(async () => jest.advanceTimersByTime(FAILED_STATE_MS));
    expect(screen.queryByText(StandardStateText.failed)).toBeNull();
    expect(screen.getByTestId('E-mail input').props.value).toBe('anna@example.com');
    expect(screen.getByTestId('Password input').props.value).toBe('password123');
    expect(loginMock).toHaveBeenCalledTimes(1); // nothing was sent again by itself
  });

  it('a double tap sends once', async () => {
    let resolve: (v: never) => void = () => {};
    loginMock.mockReturnValueOnce(new Promise((r) => (resolve = r)));
    await fill('anna@example.com', 'password123');
    const button = screen.getAllByText('Log in')[1];
    await fireEvent.press(button);
    await fireEvent.press(button);
    expect(loginMock).toHaveBeenCalledTimes(1);
    await act(async () => resolve({ accessToken: 'a', refreshToken: 'r' } as never));
  });
});
