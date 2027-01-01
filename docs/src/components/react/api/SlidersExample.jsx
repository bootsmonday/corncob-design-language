import { withDocsHydrationSignal } from '../DocsHydrationSignal';
import { CORN_SLIDER_SIZES, CornSlider } from '@bootsmonday/corncob-design-language-react';

function SlidersExample() {
  return (
    <div className="corn-form">
      <CornSlider id="react-api-slider" label="Volume" defaultValue={40} />
      <p>
        Supported sizes: <code>{CORN_SLIDER_SIZES.join(', ')}</code>
      </p>
    </div>
  );
}

export default withDocsHydrationSignal(SlidersExample);
