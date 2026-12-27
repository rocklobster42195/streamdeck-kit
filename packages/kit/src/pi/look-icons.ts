// The looks of the family's dials and keys as symbols for <pi-choice> tiles (24 × 24 paths, one
// colour): each drawn as the touch strip shows it, the same in every plugin.
import { mdiChartDonut, mdiCircleSlice3 } from '@mdi/js';

/** Two rows of LEDs (left and right), each with its peak. */
const DIGITAL = 'M2.6 5.25h1.3a0.6 0.6 0 0 1 0.6 0.6v4.8a0.6 0.6 0 0 1 -0.6 0.6h-1.3a0.6 0.6 0 0 1 -0.6 -0.6v-4.8a0.6 0.6 0 0 1 0.6 -0.6zM6.1 5.25h1.3a0.6 0.6 0 0 1 0.6 0.6v4.8a0.6 0.6 0 0 1 -0.6 0.6h-1.3a0.6 0.6 0 0 1 -0.6 -0.6v-4.8a0.6 0.6 0 0 1 0.6 -0.6zM9.6 5.25h1.3a0.6 0.6 0 0 1 0.6 0.6v4.8a0.6 0.6 0 0 1 -0.6 0.6h-1.3a0.6 0.6 0 0 1 -0.6 -0.6v-4.8a0.6 0.6 0 0 1 0.6 -0.6zM13.1 5.25h1.3a0.6 0.6 0 0 1 0.6 0.6v4.8a0.6 0.6 0 0 1 -0.6 0.6h-1.3a0.6 0.6 0 0 1 -0.6 -0.6v-4.8a0.6 0.6 0 0 1 0.6 -0.6zM21.1 5.25h0.3a0.6 0.6 0 0 1 0.6 0.6v4.8a0.6 0.6 0 0 1 -0.6 0.6h-0.3a0.6 0.6 0 0 1 -0.6 -0.6v-4.8a0.6 0.6 0 0 1 0.6 -0.6zM2.6 12.75h1.3a0.6 0.6 0 0 1 0.6 0.6v4.8a0.6 0.6 0 0 1 -0.6 0.6h-1.3a0.6 0.6 0 0 1 -0.6 -0.6v-4.8a0.6 0.6 0 0 1 0.6 -0.6zM6.1 12.75h1.3a0.6 0.6 0 0 1 0.6 0.6v4.8a0.6 0.6 0 0 1 -0.6 0.6h-1.3a0.6 0.6 0 0 1 -0.6 -0.6v-4.8a0.6 0.6 0 0 1 0.6 -0.6zM9.6 12.75h1.3a0.6 0.6 0 0 1 0.6 0.6v4.8a0.6 0.6 0 0 1 -0.6 0.6h-1.3a0.6 0.6 0 0 1 -0.6 -0.6v-4.8a0.6 0.6 0 0 1 0.6 -0.6zM17.6 12.75h0.3a0.6 0.6 0 0 1 0.6 0.6v4.8a0.6 0.6 0 0 1 -0.6 0.6h-0.3a0.6 0.6 0 0 1 -0.6 -0.6v-4.8a0.6 0.6 0 0 1 0.6 -0.6z';
/** An analog VU meter: frame, scale and needle. */
const CLASSIC = 'M4 4h16a3 3 0 0 1 3 3v10a3 3 0 0 1 -3 3h-16a3 3 0 0 1 -3 -3v-10a3 3 0 0 1 3 -3zM4.1 5.5a1.6 1.6 0 0 0 -1.6 1.6v9.8a1.6 1.6 0 0 0 1.6 1.6h15.8a1.6 1.6 0 0 0 1.6 -1.6v-9.8a1.6 1.6 0 0 0 -1.6 -1.6zM5 12.6A9.6 9.6 0 0 1 19 12.6L17.95 13.67A8.1 8.1 0 0 0 6.05 13.67ZM11.3 18.5L15.9 8.6L17.2 9.2L13 18.5Z';
/** A ring with a gap at the bottom. */
const OPEN = 'M5.28 18.72A9.5 9.5 0 1 1 18.72 18.72A1.5 1.5 0 0 1 16.6 16.6A6.5 6.5 0 1 0 7.4 16.6A1.5 1.5 0 0 1 5.28 18.72Z';
/** A half circle with the same stroke and round ends. */
const HALF = 'M2.5 15.5A9.5 9.5 0 0 1 21.5 15.5A1.5 1.5 0 0 1 18.5 15.5A6.5 6.5 0 0 0 5.5 15.5A1.5 1.5 0 0 1 2.5 15.5Z';
/** A horizontal bar in its frame. */
const BAR = 'M5 8h14a4 4 0 0 1 0 8H5a4 4 0 0 1 0-8zM5 9.5a2.5 2.5 0 0 0 0 5h14a2.5 2.5 0 0 0 0-5zM5 10.75h7a1.25 1.25 0 0 1 0 2.5H5a1.25 1.25 0 0 1 0-2.5z';

/** For `initChoiceOptions({ ...LOOK_ICONS, … })`. */
export const LOOK_ICONS = { digital: DIGITAL, classic: CLASSIC, ring: mdiChartDonut, pie: mdiCircleSlice3, open: OPEN, half: HALF, bar: BAR } as const;
