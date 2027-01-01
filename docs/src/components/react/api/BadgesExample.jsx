import { withDocsHydrationSignal } from '../DocsHydrationSignal';
import { CornBadge } from '@bootsmonday/corncob-design-language-react';

function BadgesExample() {
  return (
    <div className="corn-form--row">
      <CornBadge>Neutral</CornBadge>
      <CornBadge variant="info">Info</CornBadge>
      <CornBadge variant="success" size="sm">
        Success
      </CornBadge>
    </div>
  );
}

export default withDocsHydrationSignal(BadgesExample);
