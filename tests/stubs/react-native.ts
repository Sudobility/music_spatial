// A stand-in for `react-native` in the native and Windows test projects:
// host components as DOM elements, so the React Native files of this package
// mount in jsdom. It draws nothing; every view reports one fixed layout.
import { createElement, forwardRef, useEffect } from 'react';
import type { ReactNode } from 'react';

declare const __SPATIAL_PLATFORM__: string;

type HostProps = {
  children?: ReactNode;
  testID?: string;
  accessibilityLabel?: string;
  onPress?: () => void;
  onLayout?: (event: { nativeEvent: { layout: typeof LAYOUT } }) => void;
};

/** Every view is laid out at this size, once, after it mounts. */
export const LAYOUT = { x: 0, y: 0, width: 800, height: 600 };

const host = (kind: string) =>
  forwardRef<HTMLDivElement, HostProps>(function Host(
    { children, testID, accessibilityLabel, onPress, onLayout },
    ref
  ) {
    useEffect(() => {
      onLayout?.({ nativeEvent: { layout: LAYOUT } });
      // Once: a real view reports its layout when it has one.
    }, []);
    return createElement(
      'div',
      {
        ref,
        'data-rn': kind,
        'data-testid': testID,
        'aria-label': accessibilityLabel,
        onClick: onPress,
      },
      children
    );
  });

export const View = host('View');
export const Pressable = host('Pressable');
export const Platform = {
  OS: __SPATIAL_PLATFORM__ === 'windows' ? 'windows' : 'ios',
};
export const StyleSheet = {
  create: <T>(styles: T): T => styles,
  absoluteFill: {},
};
export const PixelRatio = { get: () => 2 };
export const requireNativeComponent = (name: string) => host(name);
