import type { HostView } from '../../../../shared/protocol.ts';
import { FIT, fitLevel } from '../../ui/fit.ts';
import { t } from '../../i18n/fr.ts';
import { slideShape } from '../slideShape.ts';
import { Placed, useMediaLayout } from './Placed.tsx';
import s from './screens.module.css';

type ContentView = Extract<HostView, { phase: 'content' }>;

export function Content({ view }: { view: ContentView }) {
  const place = useMediaLayout(view.slide.media, slideShape(view.slide));
  return (
    <main className={`${s.tv} ${s.contentGrid}`} data-layout={place.layout}>
      <div className={`${s.meta} num`}><span>{t.progress(view.progress.index + 1, view.progress.total)}</span></div>
      <Placed
        media={view.slide.media}
        place={place}
        paused={view.paused}
        muted={view.muted}
        text={
          <>
            <h1 className={s.q} data-fit={fitLevel(view.slide.title, FIT.tvQuestion)}>{view.slide.title}</h1>
            {view.slide.body && <p className={s.contentText}>{view.slide.body}</p>}
          </>
        }
      />
    </main>
  );
}
