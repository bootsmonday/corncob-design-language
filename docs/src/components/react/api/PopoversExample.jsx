import { withDocsHydrationSignal } from '../DocsHydrationSignal';
import { CORN_POPOVER_POSITIONS, CornPopover, CornPopoverContent, CornPopoverTrigger } from '@bootsmonday/corncob-design-language-react';

function PopoversExample() {
  return (
    <div className="corn-form">
      <CornPopover id="react-api-popover" position="top">
        <CornPopoverTrigger>Open popover</CornPopoverTrigger>
        <CornPopoverContent>
          <p>Popover content.</p>
        </CornPopoverContent>
      </CornPopover>
      <p>
        Supported positions: <code>{CORN_POPOVER_POSITIONS.join(', ')}</code>
      </p>
    </div>
  );
}

export default withDocsHydrationSignal(PopoversExample);
