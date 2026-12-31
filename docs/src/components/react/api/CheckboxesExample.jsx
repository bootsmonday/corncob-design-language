import { CornCheckbox, CornCheckboxGroup } from '@bootsmonday/corncob-design-language-react';

export default function CheckboxesExample() {
  return (
    <div className="corn-form">
      <CornCheckboxGroup legend="Options" name="react-api-checkboxes">
        <CornCheckbox>Checkbox One</CornCheckbox>
        <CornCheckbox defaultChecked>Checkbox Two</CornCheckbox>
        <CornCheckbox disabled>Disabled</CornCheckbox>
      </CornCheckboxGroup>
      <CornCheckboxGroup legend="Partial selection" name="react-api-partial">
        <CornCheckbox indeterminate>Indeterminate checkbox</CornCheckbox>
      </CornCheckboxGroup>
    </div>
  );
}
