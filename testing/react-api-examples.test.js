import { render } from '@testing-library/react';
import UtilitiesExample from '../docs/src/components/react/api/UtilitiesExample.jsx';
import ButtonsExample from '../docs/src/components/react/api/ButtonsExample.jsx';
import BadgesExample from '../docs/src/components/react/api/BadgesExample.jsx';
import MessagesExample from '../docs/src/components/react/api/MessagesExample.jsx';
import ModalsExample from '../docs/src/components/react/api/ModalsExample.jsx';
import ExpandablesExample from '../docs/src/components/react/api/ExpandablesExample.jsx';
import PanelsExample from '../docs/src/components/react/api/PanelsExample.jsx';
import FootersExample from '../docs/src/components/react/api/FootersExample.jsx';
import TextInputsExample from '../docs/src/components/react/api/TextInputsExample.jsx';
import LinksExample from '../docs/src/components/react/api/LinksExample.jsx';
import CheckboxesExample from '../docs/src/components/react/api/CheckboxesExample.jsx';
import RadioButtonsExample from '../docs/src/components/react/api/RadioButtonsExample.jsx';
import PopoversExample from '../docs/src/components/react/api/PopoversExample.jsx';
import SelectsExample from '../docs/src/components/react/api/SelectsExample.jsx';
import SlidersExample from '../docs/src/components/react/api/SlidersExample.jsx';
import TogglesExample from '../docs/src/components/react/api/TogglesExample.jsx';
import PanelMenusExample from '../docs/src/components/react/api/PanelMenusExample.jsx';
import ToastsExample from '../docs/src/components/react/api/ToastsExample.jsx';
import HeadersExample from '../docs/src/components/react/api/HeadersExample.jsx';
import TooltipsExample from '../docs/src/components/react/api/TooltipsExample.jsx';

const examples = [
  ['utilities', UtilitiesExample],
  ['buttons', ButtonsExample],
  ['badges', BadgesExample],
  ['messages', MessagesExample],
  ['modals', ModalsExample],
  ['expandables', ExpandablesExample],
  ['panels', PanelsExample],
  ['footers', FootersExample],
  ['text-inputs', TextInputsExample],
  ['links', LinksExample],
  ['checkboxes', CheckboxesExample],
  ['radio-buttons', RadioButtonsExample],
  ['popovers', PopoversExample],
  ['selects', SelectsExample],
  ['sliders', SlidersExample],
  ['toggles', TogglesExample],
  ['panel-menus', PanelMenusExample],
  ['toasts', ToastsExample],
  ['headers', HeadersExample],
  ['tooltips', TooltipsExample],
];

describe('React API reference examples', () => {
  test.each(examples)('%s example renders', (_name, Example) => {
    const { container } = render(<Example />);
    expect(container.childNodes.length).toBeGreaterThan(0);
    expect(container.textContent.length).toBeGreaterThan(0);
  });

  test('a missing example export fails to render', () => {
    const MissingExample = undefined;
    expect(() => render(<MissingExample />)).toThrow();
  });
});
