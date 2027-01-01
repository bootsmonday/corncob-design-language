import { withDocsHydrationSignal } from '../DocsHydrationSignal';
import { CORN_TOGGLE_SIZES, CornToggle, CornToggleGroup } from '@bootsmonday/corncob-design-language-react';

function TogglesExample() {
  return (
    <div className="corn-form">
      <CornToggleGroup legend="View" name="react-api-view" size="md">
        <CornToggle value="list" defaultChecked>
          List
        </CornToggle>
        <CornToggle value="grid">Grid</CornToggle>
      </CornToggleGroup>
      <p>
        Supported sizes: <code>{CORN_TOGGLE_SIZES.join(', ')}</code>
      </p>
    </div>
  );
}

export default withDocsHydrationSignal(TogglesExample);
