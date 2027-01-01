import { CornMessage, CornMessageContent, CornMessageStatus, CornMessageTitle } from '@bootsmonday/corncob-design-language-react';

export default function MessagesExample() {
  return (
    <CornMessage variant="success">
      <CornMessageStatus>Success</CornMessageStatus>
      <CornMessageContent>
        <CornMessageTitle>Saved</CornMessageTitle>
        The record was updated.
      </CornMessageContent>
    </CornMessage>
  );
}
