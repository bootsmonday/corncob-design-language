import {
  CornButton,
  CornCheckbox,
  CornCheckboxGroup,
  CornFormItem,
  CornLink,
  CornMessage,
  CornSelect,
  CornSelectOption,
  CornTextInput,
  joinClassNames,
} from '@bootsmonday/corncob-design-language-react';

export function ValidUsage() {
  return (
    <>
      <CornFormItem>
        <CornButton type="submit" variant="primary" data-testid="save" aria-label="Save">
          Save
        </CornButton>
        <CornButton as="a" href="/help">
          Help
        </CornButton>
        <CornLink href="/docs" id="docs-link" aria-current="page">
          Docs
        </CornLink>
        <CornTextInput label="Name" placeholder="Enter Full Name..." size="md" />
        <CornMessage variant="success">Saved</CornMessage>
        <CornCheckbox name="agree" label="Agree" />
        <CornCheckboxGroup name="toppings" legend="Toppings">
          <CornCheckbox value="corn">Corn</CornCheckbox>
        </CornCheckboxGroup>
        <CornSelect label="Flavor" name="flavor">
          <CornSelectOption value="vanilla">Vanilla</CornSelectOption>
        </CornSelect>
        {joinClassNames('corn-button', false, null, undefined)}
      </CornFormItem>
      <CornFormItem as="fieldset" disabled form="f" name="n">
        <legend>Options</legend>
      </CornFormItem>
    </>
  );
}
