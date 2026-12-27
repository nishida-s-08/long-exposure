import watch, { studio as watchStudio } from './watch.js'
import lock, { studio as lockStudio } from './lock.js'
import * as moka from './moka.js'
import * as box from './musicbox.js'
export const SCENES = {
  watch: { label: 'Watch', build: watch, studio: watchStudio, start: 2.5, times: [['beat', 12]] },
  moka: { label: 'Moka pot', build: moka.default, studio: moka.studio, start: 14.6, end: 16, times: [['ask', 3], ['press', 4], ['funnel', 4], ['climb', 4], ['answer', 4]] },
  box: { label: 'Music box', build: box.default, studio: box.studio, start: 5.5, times: [['ask', 3], ['spring', 4], ['pluck', 3.4], ['comb', 3.4], ['tune', 5]] },
  lock: { label: 'Lock', build: lock, studio: lockStudio, start: 12.2, times: [['ask', 3.2], ['pins', 4.5], ['insert', 4], ['align', 3.5], ['turn', 4.4]] },
}
