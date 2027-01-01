import { withDocsHydrationSignal } from '../DocsHydrationSignal';
import { useEffect } from 'react';
import { CornFormItem, joinClassNames, registerCornElements } from '@bootsmonday/corncob-design-language-react';

function UtilitiesExample() {
  useEffect(() => {
    registerCornElements();
  }, []);

  return (
    <div className="corn-form">
      <CornFormItem className={joinClassNames('docs-react-api-item', false, null)}>
        <p>
          <code>joinClassNames</code> produced <code>{joinClassNames('corn-form--item', false, 'extra')}</code>.
        </p>
      </CornFormItem>
      <CornFormItem as="fieldset">
        <legend>Fieldset host</legend>
        Form item rendered as a fieldset.
      </CornFormItem>
    </div>
  );
}

export default withDocsHydrationSignal(UtilitiesExample);
