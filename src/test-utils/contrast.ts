/**
 * WCAG 2.x contrast helpers for tests: token pairs (colors.contrast.test.ts) and
 * the colours a rendered component actually uses (`renderedTextContrast`).
 */
import { StyleProp, StyleSheet, TextStyle } from 'react-native';

/** AA for text under 18.66px bold / 24px regular. */
export const AA_SMALL_TEXT = 4.5;

/** AA for text of at least 18.66px bold or 24px regular. */
export const AA_LARGE_TEXT = 3;

/** WCAG 2.x relative luminance of a #RRGGBB colour. */
const relativeLuminance = (hex: string): number => {
    const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
    if (!match) {
        throw new Error(`Expected a #RRGGBB colour, got ${hex}`);
    }
    const [red, green, blue] = match.slice(1).map((channel) => {
        const value = parseInt(channel, 16) / 255;
        return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

/** WCAG 2.x contrast ratio between two #RRGGBB colours (1–21). */
export const contrastRatio = (first: string, second: string): number => {
    const [lighter, darker] = [relativeLuminance(first), relativeLuminance(second)].sort((a, b) => b - a);
    return (lighter + 0.05) / (darker + 0.05);
};

/** The parts of a rendered host element (RNTL query result) this helper reads. */
interface RenderedElement {
    props: { style?: StyleProp<TextStyle> };
    parent: RenderedElement | null;
}

/**
 * Contrast between a rendered Text's colour and the background of its nearest
 * ancestor that sets one. Both must be opaque #RRGGBB colours.
 */
export const renderedTextContrast = (text: RenderedElement): number => {
    const color = StyleSheet.flatten(text.props.style)?.color;
    let background: unknown;
    for (let node = text.parent; node && background === undefined; node = node.parent) {
        background = StyleSheet.flatten(node.props.style)?.backgroundColor;
    }
    if (typeof color !== 'string' || typeof background !== 'string') {
        throw new Error(`Expected a text colour and an ancestor background, got ${String(color)} on ${String(background)}`);
    }
    return contrastRatio(color, background);
};
