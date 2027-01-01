import { withDocsHydrationSignal } from '../DocsHydrationSignal';
import { CORN_TOOLTIP_POSITIONS, CornButton, CornTooltip } from '@bootsmonday/corncob-design-language-react';

function TooltipsExample() {
  return (
    <div className="corn-form">
      <CornButton type="button" className="corn-tooltip--anchor">
        Hover or focus
        <CornTooltip position="top">Default tooltip</CornTooltip>
      </CornButton>
      <p>
        Supported positions: <code>{CORN_TOOLTIP_POSITIONS.join(', ')}</code>
      </p>
    </div>
  );
}

export default withDocsHydrationSignal(TooltipsExample);
