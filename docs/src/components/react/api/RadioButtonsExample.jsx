import { withDocsHydrationSignal } from '../DocsHydrationSignal';
import { CornRadioButton, CornRadioButtonGroup } from '@bootsmonday/corncob-design-language-react';

function RadioButtonsExample() {
  return (
    <CornRadioButtonGroup legend="Plan" name="react-api-plan">
      <CornRadioButton value="starter" defaultChecked>
        Starter
      </CornRadioButton>
      <CornRadioButton value="pro">Pro</CornRadioButton>
    </CornRadioButtonGroup>
  );
}

export default withDocsHydrationSignal(RadioButtonsExample);
