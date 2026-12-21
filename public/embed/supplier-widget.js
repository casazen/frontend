// The embed code places this script directly after its iframe. No customer data crosses origins.
(() => {
  const script = document.currentScript;
  const frame = script?.previousElementSibling;
  if (!(frame instanceof HTMLIFrameElement)) return;
  const target = new URL(script.src).origin;
  const send = () => frame.contentWindow?.postMessage({ type: 'casazen:supplier:init' }, target);
  frame.addEventListener('load', send);
  window.addEventListener('message', function ready(event) {
    if (event.source !== frame.contentWindow || event.origin !== target || event.data?.type !== 'casazen:supplier:ready') return;
    window.removeEventListener('message', ready);
    send();
  });
  send();
})();
