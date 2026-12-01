import { Suspense, lazy, type ComponentProps } from 'react';
import s from './player.module.css';

// The part names and pictures are only needed once the picker is on screen: keep them out of the first load.
const Picker = lazy(() => import('./PartsPicker.tsx'));

export function PartsPicker(props: ComponentProps<typeof Picker>) {
  return (
    <Suspense fallback={<div className={s.partsWait} aria-hidden="true" />}>
      <Picker {...props} />
    </Suspense>
  );
}
