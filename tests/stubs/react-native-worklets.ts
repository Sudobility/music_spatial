// A stand-in for `react-native-worklets`: there is one thread here.
export const scheduleOnRN = <A extends unknown[]>(
  fn: (...args: A) => void,
  ...args: A
) => fn(...args);
