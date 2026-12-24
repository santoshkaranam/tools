import { fireEvent, render, screen } from '@testing-library/react';

import ColorPage from '@/pages/color';
import CountPage from '@/pages/count';
import Index from '@/pages/index';
import JwtPage from '@/pages/jwt';
import UrlPage from '@/pages/url';
import UuidPage from '@/pages/uuid';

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
    ['/url', '/base64', '/jwt', '/json', '/epoch', '/gis/deg2m', '/gis/geojson', '/count', '/color', '/uuid'].forEach((p) => {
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

describe('creator section', () => {
  it('shows the profile photo and links', () => {
    render(<Index />);
    expect(screen.getByAltText(/Santosh Karanam/)).toHaveAttribute(
      'src',
      expect.stringContaining('profile.jpg')
    );
    const profiles = screen.getByRole('list', { name: 'Profiles' });
    expect(profiles).toHaveTextContent('GitHub');
    expect(profiles).toHaveTextContent('LinkedIn');
    expect(profiles).toHaveTextContent('C# Corner');
  });
});

describe('Counter tool', () => {
  it('shows characters and words as you type', () => {
    render(<CountPage />);
    fireEvent.change(screen.getByLabelText('Your text'), {
      target: { value: 'Hello neon world' },
    });
    expect(screen.getByTestId('count-chars')).toHaveTextContent('16');
    expect(screen.getByTestId('count-words')).toHaveTextContent('3');
  });
});

describe('Color tool', () => {
  it('shows HEX and RGB values and copies a swatch on double-click', async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(<ColorPage />);
    fireEvent.change(screen.getByLabelText('Color value'), {
      target: { value: 'rgb(59, 130, 246)' },
    });
    expect(screen.getByTestId('value-hex')).toHaveTextContent('#3b82f6');
    expect(screen.getByTestId('value-rgb')).toHaveTextContent('rgb(59, 130, 246)');
    fireEvent.doubleClick(screen.getByRole('button', { name: 'blue-700 #1d4ed8' }));
    expect(writeText).toHaveBeenCalledWith('#1d4ed8');
    expect(await screen.findByTestId('toast')).toHaveTextContent('Copied #1d4ed8');
  });
});

describe('UUID tool', () => {
  it('generates v4 UUIDs and inspects them', async () => {
    render(<UuidPage />);
    const items = await screen.findAllByTestId('uuid');
    expect(items).toHaveLength(5);
    items.forEach((el) =>
      expect(el).toHaveTextContent(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    );
    fireEvent.click(screen.getByText('Use first generated'));
    expect(await screen.findByTestId('uuid-info')).toHaveTextContent('Version 4');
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
