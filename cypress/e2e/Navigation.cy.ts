const TOOLS = [
  { path: '/url/', heading: 'URL Encode / Decode' },
  { path: '/base64/', heading: 'Base64 Encode / Decode' },
  { path: '/jwt/', heading: 'JWT Decoder' },
  { path: '/json/', heading: 'JSON Formatter' },
  { path: '/epoch/', heading: 'Epoch Converter' },
  { path: '/deg2m/', heading: 'Degrees ⇄ Meters' },
];

describe('Navigation', () => {
  beforeEach(() => {
    cy.setCookie('dt-consent', 'essential');
  });

  it('opens every tool from the landing page', () => {
    TOOLS.forEach(({ path, heading }) => {
      cy.visit('/');
      cy.get(`#tools a[href="${path.replace(/\/$/, '')}"]`).click();
      cy.location('pathname').should('eq', path);
      cy.findByRole('heading', { level: 1, name: heading });
    });
  });

  it('redirects legacy URLs to the short paths', () => {
    cy.visit('/jwtdecode/');
    cy.location('pathname').should('eq', '/jwt/');
  });

  it('toggles between dark and light mode', () => {
    cy.visit('/');
    cy.get('html').should('have.class', 'dark');
    cy.get('[data-testid=theme-toggle]').click();
    cy.get('html').should('not.have.class', 'dark');
    cy.reload();
    cy.get('html').should('not.have.class', 'dark');
  });

  it('asks for cookie consent once', () => {
    cy.clearCookies();
    cy.visit('/');
    cy.get('[data-testid=cookie-banner]').within(() => {
      cy.findByRole('link', { name: 'Privacy Policy' });
      cy.findByRole('link', { name: 'Terms of Use' });
      cy.findByRole('button', { name: 'Essential only' }).click();
    });
    cy.reload();
    cy.get('[data-testid=cookie-banner]').should('not.exist');
  });
});
