import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { keyCodes } from '@editorjs/helpers';
import { Flipper } from './flipper.js';

/**
 * Minimal stand-in for an item element: Flipper toggles a class on it, scrolls it into view and clicks it.
 * Only standard methods are stubbed, so that calling an engine-specific one fails here as it does in a browser without it
 * @param click - mock called when the item is clicked
 */
function createItem(click: Mock): HTMLElement {
  const classes = new Set<string>();

  return {
    classList: {
      add: (name: string) => classes.add(name),
      remove: (name: string) => classes.delete(name),
      contains: (name: string) => classes.has(name),
    },
    click,
    scrollIntoView: vi.fn(),
  } as unknown as HTMLElement;
}

/**
 * Dispatches a cancelable keydown on the stubbed document, the way the browser would
 * @param keyCode - code of the pressed key
 * @param shiftKey - whether Shift is held
 */
function pressKey(keyCode: number, shiftKey = false): Event {
  const event = new Event('keydown', { cancelable: true });

  Object.defineProperties(event, {
    keyCode: { value: keyCode },
    shiftKey: { value: shiftKey },
  });

  document.dispatchEvent(event);

  return event;
}

describe('Flipper', () => {
  let clicks: Mock[];
  let items: HTMLElement[];
  let flipper: Flipper;

  beforeEach(() => {
    vi.stubGlobal('document', new EventTarget());

    clicks = [vi.fn(), vi.fn()];
    items = clicks.map(createItem);
    flipper = new Flipper({
      items,
      focusedItemClass: 'focused',
      allowedKeys: [keyCodes.UP, keyCodes.DOWN, keyCodes.ENTER],
    });
    flipper.activate();
  });

  afterEach(() => {
    flipper.deactivate();
    vi.unstubAllGlobals();
  });

  describe('Enter', () => {
    it('should let Enter pass through when no item is focused', () => {
      const event = pressKey(keyCodes.ENTER);

      expect(event.defaultPrevented).toBe(false);
      expect(clicks[0]).not.toHaveBeenCalled();
      expect(clicks[1]).not.toHaveBeenCalled();
    });

    it('should click the focused item and prevent the default action on Enter', () => {
      pressKey(keyCodes.DOWN);

      const event = pressKey(keyCodes.ENTER);

      expect(event.defaultPrevented).toBe(true);
      expect(clicks[0]).toHaveBeenCalledTimes(1);
    });

    it('should call activateCallback on Enter when no item is focused', () => {
      const activateCallback = vi.fn();

      flipper.deactivate();
      flipper = new Flipper({
        items,
        allowedKeys: [keyCodes.ENTER],
        activateCallback,
      });
      flipper.activate();

      pressKey(keyCodes.ENTER);

      expect(activateCallback).toHaveBeenCalledTimes(1);
    });

    it('should ignore Enter when it is not an allowed key', () => {
      flipper.deactivate();
      flipper = new Flipper({
        items,
        allowedKeys: [keyCodes.DOWN],
      });
      flipper.activate();
      pressKey(keyCodes.DOWN);

      const event = pressKey(keyCodes.ENTER);

      expect(event.defaultPrevented).toBe(false);
      expect(clicks[0]).not.toHaveBeenCalled();
    });
  });

  describe('arrows', () => {
    it('should prevent the default action and move the cursor, even when no item is focused', () => {
      const event = pressKey(keyCodes.DOWN);

      expect(event.defaultPrevented).toBe(true);
      expect(flipper.currentItem).toBe(items[0]);
    });

    it('should scroll the focused item into view and run the flip callbacks', () => {
      const onFlip = vi.fn();
      const scrollIntoView = vi.spyOn(items[0], 'scrollIntoView');

      flipper.onFlip(onFlip);
      pressKey(keyCodes.DOWN);

      expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
      expect(onFlip).toHaveBeenCalledTimes(1);
    });

    it('should prefer scrollIntoViewIfNeeded where the browser has it', () => {
      const onFlip = vi.fn();
      const scrollIntoView = vi.spyOn(items[0], 'scrollIntoView');
      const scrollIntoViewIfNeeded = vi.fn();

      Object.assign(items[0], { scrollIntoViewIfNeeded });
      flipper.onFlip(onFlip);
      pressKey(keyCodes.DOWN);

      expect(scrollIntoViewIfNeeded).toHaveBeenCalledTimes(1);
      expect(scrollIntoView).not.toHaveBeenCalled();
      expect(onFlip).toHaveBeenCalledTimes(1);
    });

    it('should leave Shift+arrow to the browser for extending a text selection', () => {
      const event = pressKey(keyCodes.UP, true);

      expect(event.defaultPrevented).toBe(false);
      expect(flipper.currentItem).toBeNull();
    });
  });
});
