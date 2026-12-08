type Adapter = {
  supported: () => Promise<boolean>;
  registered: () => Promise<boolean>;
  allowed: () => Promise<boolean>;
  register: () => Promise<void>;
  unregister: () => Promise<void>;
};
export function createBackgroundRegistration(adapter: Adapter) {
  let queue = Promise.resolve();
  let desired = false;
  return (enabled: boolean) => {
    desired = enabled;
    queue = queue
      .catch(() => {})
      .then(async () => {
        if (!(await adapter.supported())) return;
        const registered = await adapter.registered();
        if (!desired) {
          if (registered) await adapter.unregister();
          return;
        }
        if ((await adapter.allowed()) && desired && !registered)
          await adapter.register();
      });
    return queue;
  };
}
