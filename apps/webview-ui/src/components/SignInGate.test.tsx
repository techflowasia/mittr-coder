import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SignInGate } from './SignInGate';

describe('SignInGate', () => {
	it('shows one Login button and nothing else, and signs in on click', async () => {
		const onSignIn = vi.fn();
		const { container } = render(<SignInGate onSignIn={onSignIn} />);
		expect(screen.getAllByRole('button')).toHaveLength(1);
		expect(container.textContent).toBe('Login');
		await userEvent.click(screen.getByRole('button', { name: 'Login' }));
		expect(onSignIn).toHaveBeenCalledOnce();
	});
});
