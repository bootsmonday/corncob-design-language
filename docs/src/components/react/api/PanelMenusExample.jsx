import { CornPanelMenu, CornPanelMenuItem, CornPanelMenuSubmenu } from '@bootsmonday/corncob-design-language-react';

export default function PanelMenusExample() {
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
