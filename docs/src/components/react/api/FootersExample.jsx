import { withDocsHydrationSignal } from '../DocsHydrationSignal';
import { CornFooter, CornFooterContent, CornFooterCopyright, CornFooterIntro, CornFooterSection, CornFooterSocial, CornLink } from '@bootsmonday/corncob-design-language-react';

function FootersExample() {
  return (
    <CornFooter>
      <CornFooterIntro>Footer intro text.</CornFooterIntro>
      <CornFooterContent>
        <CornFooterSection title="Company">
          <ul>
            <li>
              <CornLink href="#about">About</CornLink>
            </li>
          </ul>
        </CornFooterSection>
      </CornFooterContent>
      <CornFooterSocial>
        <CornLink href="#social" aria-label="Social">
          Social
        </CornLink>
      </CornFooterSocial>
      <CornFooterCopyright>© 2026 Corncob</CornFooterCopyright>
    </CornFooter>
  );
}

export default withDocsHydrationSignal(FootersExample);
