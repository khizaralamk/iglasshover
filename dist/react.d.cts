import { G as GlassOptions } from './options-CMtSiPXZ.cjs';

type GlassLensProps = Partial<GlassOptions> & {
    /** Change this value (theme, route) to make the lens repaint the page. */
    refreshKey?: unknown;
};
/** <GlassLens /> anywhere in your app: the lens follows the mouse over the whole page. Renders nothing itself. */
declare function GlassLens({ refreshKey, ...options }: GlassLensProps): null;

export { GlassLens, type GlassLensProps, GlassLens as default };
