import { Suspense, lazy, type ComponentProps } from 'react';

// Only players who tap "Dessiner" need the pad: keep it out of the first load.
const Pad = lazy(() => import('./DoodlePad.tsx').then((m) => ({ default: m.DoodlePad })));

export function DoodlePad(props: ComponentProps<typeof Pad>) {
  return (
    <Suspense fallback={null}>
      <Pad {...props} />
    </Suspense>
  );
}
