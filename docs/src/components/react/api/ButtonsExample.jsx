import { withDocsHydrationSignal } from '../DocsHydrationSignal';
import { CornButton, CornButtonBar } from '@bootsmonday/corncob-design-language-react';

function ButtonsExample() {
  return (
    <div className="corn-form">
      <div className="corn-form--row">
        <CornButton type="button">Primary</CornButton>
        <CornButton type="button" variant="secondary">
          Secondary
        </CornButton>
        <CornButton type="button" variant="danger" size="sm">
          Danger
        </CornButton>
        <CornButton as="a" href="#react-api-button-link">
          Link button
        </CornButton>
      </div>
      <CornButtonBar overflowLabel="More">
        <CornButton type="button">One</CornButton>
        <CornButton type="button" variant="secondary">
          Two
        </CornButton>
        <CornButton type="button" variant="secondary">
          Three
        </CornButton>
      </CornButtonBar>
    </div>
  );
}

export default withDocsHydrationSignal(ButtonsExample);
