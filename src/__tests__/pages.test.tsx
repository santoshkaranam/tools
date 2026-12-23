import { fireEvent, render, screen } from '@testing-library/react';

import Index from '@/pages/index';
import JwtPage from '@/pages/jwt';
import UrlPage from '@/pages/url';

jest.mock('next/router', () => ({
  useRouter: () => ({
    pathname: '/',
    push: jest.fn(),
    replace: jest.fn(),
    events: { on: jest.fn(), off: jest.fn() },
  }),
}));

// next/head renders into document.head; inline it for assertions.
jest.mock('next/head', () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => children,
}));

describe('landing page', () => {
  it('lists every tool with its short path', () => {
    render(<Index />);
    ['/url', '/base64', '/jwt', '/json', '/epoch', '/deg2m'].forEach((p) => {
      expect(screen.getAllByText(p).length).toBeGreaterThan(0);
    });
  });

  it('shows the cookie banner with links to terms and privacy', () => {
    render(<Index />);
    const banner = screen.getByTestId('cookie-banner');
    expect(banner).toHaveTextContent('Terms of Use');
    expect(banner).toHaveTextContent('Privacy Policy');
  });

  it('suggests a tool for pasted input', () => {
    render(<Index />);
    fireEvent.change(screen.getByLabelText('Paste anything to decode'), {
      target: { value: '{"a":1}' },
    });
    expect(screen.getByText('Looks like:')).toBeInTheDocument();
  });
});

describe('URL tool', () => {
  it('decodes as you type and reports malformed input', () => {
    render(<UrlPage />);
    const input = screen.getByLabelText('Encoded text');
    fireEvent.change(input, { target: { value: 'caf%C3%A9' } });
    expect(screen.getByLabelText('Decoded')).toHaveValue('café');
    fireEvent.change(input, { target: { value: '%E0%A4%A' } });
    expect(screen.getByRole('alert')).toHaveTextContent('Malformed');
  });
});

describe('JWT tool', () => {
  it('decodes a sample token', () => {
    render(<JwtPage />);
    fireEvent.click(screen.getByText('Sample'));
    expect(screen.getByText('Header')).toBeInTheDocument();
    expect(screen.getAllByText(/Ada Lovelace/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Active · expires in/)).toBeInTheDocument();
  });
});
