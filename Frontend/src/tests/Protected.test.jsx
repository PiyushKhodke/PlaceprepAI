import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import Protected from '../features/auth/components/Protected';
import * as authHook from '../features/auth/hooks/useAuth';

vi.mock('../features/auth/hooks/useAuth', () => ({
  useAuth: vi.fn(),
}));

describe('Protected Route Component', () => {
  it('renders loading spinner while session verification is pending', () => {
    vi.spyOn(authHook, 'useAuth').mockReturnValue({
      user: null,
      loading: true,
    });

    render(
      <MemoryRouter>
        <Protected>
          <div>Protected Content</div>
        </Protected>
      </MemoryRouter>
    );

    expect(screen.getByText(/Verifying session…/i)).toBeInTheDocument();
    expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
  });

  it('redirects to /login if user is unauthenticated', () => {
    vi.spyOn(authHook, 'useAuth').mockReturnValue({
      user: null,
      loading: false,
    });

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route
            path="/dashboard"
            element={
              <Protected>
                <div>Protected Content</div>
              </Protected>
            }
          />
          <Route path="/login" element={<div>Login Page</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Login Page')).toBeInTheDocument();
    expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
  });

  it('renders children if user is authenticated', () => {
    vi.spyOn(authHook, 'useAuth').mockReturnValue({
      user: { id: 'u1', name: 'Demo User', role: 'student' },
      loading: false,
    });

    render(
      <MemoryRouter>
        <Protected>
          <div>Protected Content</div>
        </Protected>
      </MemoryRouter>
    );

    expect(screen.getByText('Protected Content')).toBeInTheDocument();
  });
});
