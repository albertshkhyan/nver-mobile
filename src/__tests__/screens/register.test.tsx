import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import RegisterScreen from '@/app/register';
import { StandardStateText } from '@/components/standard-state';
import { FAILED_STATE_MS } from '@/hooks/use-request';
import { register } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';
import { AuthText } from '@/lib/auth-form';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() } }));
jest.mock('@/lib/api/auth', () => ({ register: jest.fn() }));

const registerMock = jest.mocked(register);

async function fill(name: string, email: string, password: string) {
  await fireEvent.changeText(screen.getByTestId('Full name input'), name);
  await fireEvent.changeText(screen.getByTestId('E-mail input'), email);
  await fireEvent.changeText(screen.getByTestId('Password input'), password);
}
const tapCreate = () => fireEvent.press(screen.getAllByText('Create account')[0]);

beforeEach(async () => {
  jest.useFakeTimers();
  registerMock.mockReset();
  jest.mocked(router.push).mockReset();
  await render(<RegisterScreen />);
});
afterEach(() => {
  jest.useRealTimers();
});

describe('T-00-09 registration', () => {
  it('empty fields → each its text, nothing sent', async () => {
    await tapCreate();
    expect(screen.getByText(AuthText.fullNameEmpty)).toBeTruthy();
    expect(screen.getByText(AuthText.emailEmpty)).toBeTruthy();
    expect(screen.getByText(AuthText.passwordEmpty)).toBeTruthy();
    expect(registerMock).not.toHaveBeenCalled();
  });

  it('a name of spaces, an e-mail in a wrong form and 7 characters → their texts', async () => {
    await fill('   ', 'anna@', '1234567');
    await tapCreate();
    expect(screen.getByText(AuthText.fullNameEmpty)).toBeTruthy();
    expect(screen.getByText(AuthText.emailInvalid)).toBeTruthy();
    expect(screen.getByText(AuthText.passwordShort)).toBeTruthy();
  });

  it('EMAIL_ALREADY_REGISTERED → the text under the e-mail; editing the e-mail clears it', async () => {
    registerMock.mockRejectedValueOnce(new ApiError(409, 'EMAIL_ALREADY_REGISTERED'));
    await fill('Anna Petrosyan', 'anna@example.com', 'password123');
    await tapCreate();
    expect(screen.getByText(AuthText.emailRegistered)).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('E-mail input'), 'anna2@example.com');
    expect(screen.queryByText(AuthText.emailRegistered)).toBeNull();
  });

  it('right fields → sent trimmed, the code screen opens', async () => {
    registerMock.mockResolvedValueOnce({ email: 'anna@example.com' });
    await fill(' Anna Petrosyan ', ' anna@example.com ', 'password123');
    await tapCreate();
    expect(registerMock).toHaveBeenCalledWith({
      fullName: 'Anna Petrosyan',
      email: 'anna@example.com',
      password: 'password123',
    });
    expect(router.push).toHaveBeenCalledWith({ pathname: '/verify', params: { email: 'anna@example.com' } });
  });

  it('a server error → the standard error state, then the form returns with its values', async () => {
    registerMock.mockRejectedValueOnce(new ApiError(503, 'UNKNOWN'));
    await fill('Anna Petrosyan', 'anna@example.com', 'password123');
    await tapCreate();
    expect(screen.getByText(StandardStateText.failed)).toBeTruthy();
    await act(async () => jest.advanceTimersByTime(FAILED_STATE_MS));
    expect(screen.getByTestId('Full name input').props.value).toBe('Anna Petrosyan');
    expect(screen.getByTestId('E-mail input').props.value).toBe('anna@example.com');
  });
});
