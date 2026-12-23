const PAGES = ['/', '/url/', '/base64/', '/jwt/', '/json/', '/epoch/', '/deg2m/', '/privacy/', '/terms/'];

describe('SEO metadata', () => {
  PAGES.forEach((path) => {
    it(`has title, description and canonical on ${path}`, () => {
      cy.visit(path);
      cy.title().should('not.be.empty');
      cy.get('head meta[name="description"]')
        .invoke('attr', 'content')
        .should('not.be.empty');
      cy.get('head link[rel="canonical"]')
        .invoke('attr', 'href')
        .should('match', new RegExp(`${path}$`));
    });
  });

  it('marks legacy redirect pages as noindex', () => {
    cy.request('/urldecode/')
      .its('body')
      .should('include', 'noindex');
  });
});
