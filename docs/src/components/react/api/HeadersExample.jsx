import { withDocsHydrationSignal } from '../DocsHydrationSignal';
import { CornButton, CornHeader, CornHeaderActions, CornHeaderCompany, CornHeaderCompanyLogo, CornHeaderCompanyName, CornHeaderNav, CornHeaderNavLink, CornHeaderTitle, CornHeaderTitleLink } from '@bootsmonday/corncob-design-language-react';

function HeadersExample() {
  return (
    <CornHeader>
      <CornHeaderCompany>
        <CornHeaderCompanyLogo>
          <span aria-hidden="true">C</span>
        </CornHeaderCompanyLogo>
        <CornHeaderCompanyName>Corncob</CornHeaderCompanyName>
      </CornHeaderCompany>
      <CornHeaderTitle>
        <CornHeaderTitleLink href="#home" current>
          Title page
        </CornHeaderTitleLink>
      </CornHeaderTitle>
      <CornHeaderNav>
        <CornHeaderNavLink href="#one" current>
          Link 1
        </CornHeaderNavLink>
        <CornHeaderNavLink href="#two">Link 2</CornHeaderNavLink>
      </CornHeaderNav>
      <CornHeaderActions>
        <CornButton type="button" size="xs">
          Action
        </CornButton>
      </CornHeaderActions>
    </CornHeader>
  );
}

export default withDocsHydrationSignal(HeadersExample);
