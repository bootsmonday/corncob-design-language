'use client';

import {
  CornButton,
  CornButtonBar,
  CornCheckbox,
  CornCheckboxGroup,
  CornExpandable,
  CornExpandableContent,
  CornExpandableSummary,
  CornSelect,
  CornSelectOption,
  CornToast,
  CornTooltip,
} from '@bootsmonday/corncob-design-language-react';
import { HydrationProbe } from './hydration-probe.jsx';

export function WrapperGallery() {
  return (
    <main>
      <HydrationProbe />
      <h1>Corncob Next.js hydration fixture</h1>

      <section>
        <h2>Button</h2>
        <CornButton type="button">Save</CornButton>
      </section>

      <section>
        <h2>Checkbox</h2>
        <CornCheckboxGroup legend="Preferences" name="preferences">
          <CornCheckbox id="pref-email">Email updates</CornCheckbox>
          <CornCheckbox id="pref-sms" defaultChecked>
            SMS updates
          </CornCheckbox>
        </CornCheckboxGroup>
      </section>

      <section>
        <h2>Tooltip</h2>
        <CornButton type="button" className="corn-tooltip--anchor">
          Help
          <CornTooltip position="top">Saved changes stay on this page.</CornTooltip>
        </CornButton>
      </section>

      <section>
        <h2>Expandable</h2>
        <CornExpandable>
          <CornExpandableSummary>Details</CornExpandableSummary>
          <CornExpandableContent>Expandable content</CornExpandableContent>
        </CornExpandable>
      </section>

      <section>
        <h2>Select</h2>
        <CornSelect id="flavor" label="Flavor" name="flavor" placeholder="Choose a flavor">
          <CornSelectOption value="vanilla">Vanilla</CornSelectOption>
          <CornSelectOption value="chocolate">Chocolate</CornSelectOption>
        </CornSelect>
      </section>

      <section>
        <h2>Button bar</h2>
        <CornButtonBar overflowLabel="More">
          <CornButton type="button" size="xs">One</CornButton>
          <CornButton type="button" size="xs">Two</CornButton>
          <CornButton type="button" size="xs">Three</CornButton>
          <CornButton type="button" size="xs">Four</CornButton>
        </CornButtonBar>
      </section>

      <section>
        <h2>Toast</h2>
        <CornToast />
      </section>
    </main>
  );
}
