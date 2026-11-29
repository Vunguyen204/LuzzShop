export const nextHistoryAttempt = (previous, payload, createId) => {
  const signature = JSON.stringify(payload);
  return previous?.signature === signature ? previous : { signature, key: createId() };
};
