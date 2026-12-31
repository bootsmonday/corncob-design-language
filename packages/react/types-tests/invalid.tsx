import {
  CornButton,
  CornCheckboxGroup,
  CornLink,
  CornMessage,
  CornRadioButton,
  CornTextInput,
  CornToggleGroup,
} from '@bootsmonday/corncob-design-language-react';

export function InvalidUsage() {
  return (
    <>
      {/* @ts-expect-error CornButton requires children */}
      <CornButton type="button" />
      {/* @ts-expect-error CornMessage variant must be a known status */}
      <CornMessage variant="fatal">Nope</CornMessage>
      {/* @ts-expect-error CornLink requires children */}
      <CornLink href="/docs" />
      {/* @ts-expect-error CornCheckboxGroup requires name */}
      <CornCheckboxGroup legend="Toppings">
        <span>Corn</span>
      </CornCheckboxGroup>
      {/* @ts-expect-error CornRadioButton requires name */}
      <CornRadioButton value="a">A</CornRadioButton>
      {/* @ts-expect-error CornToggleGroup requires name */}
      <CornToggleGroup legend="View">
        <span>List</span>
      </CornToggleGroup>
      {/* @ts-expect-error native input size is omitted; CornTextInput size is a Corncob token */}
      <CornTextInput size={12} />
    </>
  );
}
