import { useRef } from 'react';
import { CornButton, CornToast } from '@bootsmonday/corncob-design-language-react';

export default function ToastsExample() {
  const toastRef = useRef(null);

  return (
    <div className="corn-form">
      <CornButton
        type="button"
        onClick={() =>
          toastRef.current?.addToast({
            type: 'success',
            text: 'Saved',
          })
        }
      >
        Show toast
      </CornButton>
      <CornToast ref={toastRef} duration="2500" count="3" />
    </div>
  );
}
