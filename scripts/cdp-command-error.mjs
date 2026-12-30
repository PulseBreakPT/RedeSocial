// Diagnostics for the local Chromium fixture only. Never include remote text,
// parameters, response bodies, headers, cookies or the error object itself.
const methods = new Set([
  'Runtime.evaluate', 'Page.navigate', 'Page.enable', 'Network.enable',
  'Network.setBlockedURLs', 'Emulation.setDeviceMetricsOverride',
  'Emulation.setTouchEmulationEnabled', 'Input.dispatchTouchEvent',
  'Input.dispatchKeyEvent', 'Emulation.clearDeviceMetricsOverride',
  'Input.dispatchMouseEvent', 'Network.getAllCookies', 'Page.reload',
]);

export function cdpCommandError(method, error) {
  const name = methods.has(method) ? method : 'unknown';
  const code = error?.code;
  const safeCode = Number.isInteger(code) && code >= -2147483648 && code <= 2147483647
    ? code : 'unknown';
  return new Error(`CDP command failed: method=${name} code=${safeCode}.`);
}
