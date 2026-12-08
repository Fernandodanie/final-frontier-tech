export async function connect(url) {
  const socket = new WebSocket(url);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  });
  let sequence = 0;
  const replies = new Map();
  const listeners = new Map();
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) {
      const pending = replies.get(message.id);
      if (!pending) return;
      clearTimeout(pending.timeout);
      replies.delete(message.id);
      if (message.error) pending.reject(new Error(message.error.message));
      else pending.resolve(message.result);
    } else {
      for (const listener of listeners.get(message.method) ?? []) listener(message.params);
    }
  };

  const call = (method, params = {}, timeoutMs = 28000) => new Promise((resolve, reject) => {
    const id = ++sequence;
    const timeout = setTimeout(() => {
      replies.delete(id);
      reject(new Error('Sin respuesta a ' + method));
    }, timeoutMs);
    replies.set(id, { resolve, reject, timeout });
    socket.send(JSON.stringify({ id, method, params }));
  });
  const on = (method, listener) => {
    if (!listeners.has(method)) listeners.set(method, new Set());
    listeners.get(method).add(listener);
    return () => listeners.get(method)?.delete(listener);
  };
  const next = method => new Promise(resolve => {
    const unsubscribe = on(method, value => {
      unsubscribe();
      resolve(value);
    });
  });
  const evaluate = async (expression, timeoutMs) => {
    const result = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, timeoutMs);
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  };
  return { call, on, next, evaluate, close: () => socket.close() };
}

export const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

export async function openTestBrowser(port) {
  const endpoint = 'http://127.0.0.1:' + port;
  const version = await (await fetch(endpoint + '/json/version')).json();
  const browser = await connect(version.webSocketDebuggerUrl);
  const { browserContextId } = await browser.call('Target.createBrowserContext');
  const { targetId } = await browser.call('Target.createTarget', { url: 'about:blank', browserContextId });
  const targets = await (await fetch(endpoint + '/json/list')).json();
  const page = await connect(targets.find(item => item.id === targetId).webSocketDebuggerUrl);
  await page.call('Page.enable');
  await page.call('Runtime.enable');
  await page.call('Performance.enable');
  await page.call('Log.enable');
  await page.call('Page.bringToFront');
  const navigate = async url => {
    const loaded = page.next('Page.loadEventFired');
    const response = await page.call('Page.navigate', { url });
    if (response.errorText) throw new Error(response.errorText);
    if (response.loaderId) await loaded;
  };
  const close = async () => {
    page.close();
    await browser.call('Target.disposeBrowserContext', { browserContextId });
    browser.close();
  };
  return { browser, page, version, targetId, browserContextId, navigate, close };
}
