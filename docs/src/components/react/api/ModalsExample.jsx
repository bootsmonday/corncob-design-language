import { withDocsHydrationSignal } from '../DocsHydrationSignal';
import { useRef } from 'react';
import { CornButton, CornModal, CornModalContent, CornModalHeader } from '@bootsmonday/corncob-design-language-react';

function ModalsExample() {
  const modalRef = useRef(null);

  return (
    <>
      <CornButton type="button" onClick={() => modalRef.current?.showModal()}>
        Show modal
      </CornButton>
      <CornModal ref={modalRef} closedby="any">
        <CornModalHeader>
          <h4>Modal header</h4>
          <CornButton type="button" size="xs" aria-label="Close" onClick={() => modalRef.current?.close()}>
            Close
          </CornButton>
        </CornModalHeader>
        <CornModalContent>
          <p>This is the modal content area.</p>
        </CornModalContent>
      </CornModal>
    </>
  );
}

export default withDocsHydrationSignal(ModalsExample);
