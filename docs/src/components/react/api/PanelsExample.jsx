import { withDocsHydrationSignal } from '../DocsHydrationSignal';
import { CornPanel } from '@bootsmonday/corncob-design-language-react';

function PanelsExample() {
  return (
    <CornPanel>
      <p>Panel content.</p>
      <CornPanel as="section">Nested panel as a section.</CornPanel>
    </CornPanel>
  );
}

export default withDocsHydrationSignal(PanelsExample);
