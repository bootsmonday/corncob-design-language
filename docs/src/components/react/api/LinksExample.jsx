import { withDocsHydrationSignal } from '../DocsHydrationSignal';
import { CornLink, CornLinkList } from '@bootsmonday/corncob-design-language-react';

function LinksExample() {
  return (
    <CornLinkList>
      <li>
        <CornLink href="#docs">Docs</CornLink>
      </li>
      <li>
        <CornLink href="#underline" underline>
          Underlined link
        </CornLink>
      </li>
    </CornLinkList>
  );
}

export default withDocsHydrationSignal(LinksExample);
