import { withDocsHydrationSignal } from '../DocsHydrationSignal';
import { CornPanelMenu, CornPanelMenuItem, CornPanelMenuSubmenu } from '@bootsmonday/corncob-design-language-react';

function PanelMenusExample() {
  return (
    <CornPanelMenu>
      <CornPanelMenuItem href="#overview" active>
        Overview
      </CornPanelMenuItem>
      <CornPanelMenuSubmenu>
        <CornPanelMenuItem href="#nested">Nested item</CornPanelMenuItem>
      </CornPanelMenuSubmenu>
    </CornPanelMenu>
  );
}

export default withDocsHydrationSignal(PanelMenusExample);
