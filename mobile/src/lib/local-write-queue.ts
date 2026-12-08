export function createWriteQueue<T>(write: (value: T) => Promise<void>) {
  let pending: Promise<void> = Promise.resolve();

  return (value: T): Promise<boolean> => {
    const operation = pending.then(() => write(value));
    pending = operation.catch(() => {});
    return operation.then(
      () => true,
      () => false,
    );
  };
}
