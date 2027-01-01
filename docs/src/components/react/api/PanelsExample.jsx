import { CornPanel } from '@bootsmonday/corncob-design-language-react';

export default function PanelsExample() {
  return (
    <CornPanel>
      <p>Panel content.</p>
      <CornPanel as="section">Nested panel as a section.</CornPanel>
    </CornPanel>
  );
}
