import { withDocsHydrationSignal } from '../DocsHydrationSignal';
import { CornAccordion, CornExpandable, CornExpandableContent, CornExpandableSummary } from '@bootsmonday/corncob-design-language-react';

function ExpandablesExample() {
  return (
    <CornAccordion>
      <CornExpandable name="react-api-accordion" open>
        <CornExpandableSummary>First section</CornExpandableSummary>
        <CornExpandableContent>First section content.</CornExpandableContent>
      </CornExpandable>
      <CornExpandable name="react-api-accordion">
        <CornExpandableSummary>Second section</CornExpandableSummary>
        <CornExpandableContent>Second section content.</CornExpandableContent>
      </CornExpandable>
    </CornAccordion>
  );
}

export default withDocsHydrationSignal(ExpandablesExample);
