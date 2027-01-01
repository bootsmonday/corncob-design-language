import { withDocsHydrationSignal } from '../DocsHydrationSignal';
import { CORN_SELECT_SIZES, CornSelect, CornSelectOption } from '@bootsmonday/corncob-design-language-react';

function SelectsExample() {
  return (
    <div className="corn-form">
      <CornSelect id="react-api-flavor" label="Flavor" name="flavor" placeholder="Choose one">
        <CornSelectOption value="vanilla">Vanilla</CornSelectOption>
        <CornSelectOption value="chocolate">Chocolate</CornSelectOption>
      </CornSelect>
      <p>
        Supported sizes: <code>{CORN_SELECT_SIZES.join(', ')}</code>
      </p>
    </div>
  );
}

export default withDocsHydrationSignal(SelectsExample);
