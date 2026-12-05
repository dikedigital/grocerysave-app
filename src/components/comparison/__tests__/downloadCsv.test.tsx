/**
 * downloadCsv (TECH_SPEC 7.1.3) in jsdom. jsdom has no URL.createObjectURL / revokeObjectURL, so
 * both are stubbed. The anchor's real click() runs; a click listener records what the anchor looked
 * like at that moment and cancels the default action, because jsdom would otherwise try to navigate
 * to the blob URL on a timer and log "Not implemented: navigation" (console.error) after the test. jsdom's Blob has no text() or arrayBuffer()
 * and there is no TextEncoder, so bytes are read with FileReader and expected bytes are spelled out.
 */
import { buildComparisonCsv, csvFilename, downloadCsv } from '../exportCsv';
import { mixedResponse } from './comparisonData';

const OBJECT_URL = 'blob:http://localhost/4b1d-csv';

/** The bytes of a Blob, read the way jsdom supports. */
function bytesOf(blob: Blob): Promise<number[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(Array.from(new Uint8Array(reader.result as ArrayBuffer)));
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}

/** Bytes of an ASCII-only string (no TextEncoder in jsdom). */
function asciiBytes(text: string): number[] {
  return Array.from(text, (char) => {
    const code = char.charCodeAt(0);
    if (code > 0x7f) throw new Error('asciiBytes: not ASCII');
    return code;
  });
}

interface Clicked {
  href: string;
  download: string;
  attached: boolean;
  tag: string;
}

describe('downloadCsv', () => {
  let events: string[];
  let blobs: Blob[];
  let clicks: Clicked[];
  let createObjectURL: jest.Mock;
  let revokeObjectURL: jest.Mock;
  const recordClick = (event: Event) => {
    event.preventDefault(); // no jsdom navigation; the click event itself still happens
    const target = event.target as HTMLAnchorElement;
    events.push('click');
    clicks.push({
      href: target.getAttribute('href') ?? '',
      download: target.getAttribute('download') ?? '',
      attached: target.isConnected,
      tag: target.tagName,
    });
  };

  beforeEach(() => {
    events = [];
    blobs = [];
    clicks = [];
    createObjectURL = jest.fn((blob: Blob) => {
      events.push('create');
      blobs.push(blob);
      return OBJECT_URL;
    });
    revokeObjectURL = jest.fn(() => events.push('revoke'));
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    document.addEventListener('click', recordClick, true);
  });

  afterEach(() => {
    document.removeEventListener('click', recordClick, true);
    // Back to jsdom's state: neither function exists.
    delete (URL as Partial<typeof URL>).createObjectURL;
    delete (URL as Partial<typeof URL>).revokeObjectURL;
  });

  it('starts with the UTF-8 BOM (EF BB BF), then the UTF-8 bytes of the text', async () => {
    downloadCsv('x.csv', 'Item,Café\r\n');
    expect(blobs).toHaveLength(1);
    // "Item,Café\r\n": é is C3 A9 in UTF-8.
    expect(await bytesOf(blobs[0])).toEqual([
      0xef, 0xbb, 0xbf, 0x49, 0x74, 0x65, 0x6d, 0x2c, 0x43, 0x61, 0x66, 0xc3, 0xa9, 0x0d, 0x0a,
    ]);
  });

  it('the file holds the comparison CSV unchanged after the BOM, CRLF and quotes included', async () => {
    const text = buildComparisonCsv(mixedResponse());
    downloadCsv(csvFilename('Weekly shop'), text);
    const bytes = await bytesOf(blobs[0]);
    expect(bytes.slice(0, 3)).toEqual([0xef, 0xbb, 0xbf]);
    expect(bytes.slice(3)).toEqual(asciiBytes(text));
  });

  it('writes the text as it is after the BOM: one already in the text is kept (so there are two)', async () => {
    // The spec's content is "the BOM followed by the UTF-8 bytes of text"; buildComparisonCsv never adds one.
    downloadCsv('x.csv', '\uFEFFa');
    expect(await bytesOf(blobs[0])).toEqual([0xef, 0xbb, 0xbf, 0xef, 0xbb, 0xbf, 0x61]);
  });

  it('has a text/csv MIME type', () => {
    downloadCsv('x.csv', 'a');
    expect(blobs[0].type.startsWith('text/csv')).toBe(true);
  });

  it('clicks exactly one anchor, attached to the document, with the object URL and the file name', () => {
    downloadCsv('weekly-shop-comparison.csv', 'a,b');
    expect(clicks).toEqual([{ href: OBJECT_URL, download: 'weekly-shop-comparison.csv', attached: true, tag: 'A' }]);
  });

  it('creates the URL, clicks, then revokes the same URL', () => {
    downloadCsv('x.csv', 'a');
    expect(events).toEqual(['create', 'click', 'revoke']);
    expect(revokeObjectURL).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith(OBJECT_URL);
  });

  it('leaves no anchor in the document', () => {
    const before = document.body.innerHTML;
    downloadCsv('x.csv', 'a');
    expect(document.querySelectorAll('a')).toHaveLength(0);
    expect(document.body.innerHTML).toBe(before);
  });

  it('logs nothing, also after the timers that follow a click have run', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      downloadCsv('x.csv', 'a');
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(consoleError).not.toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
    }
  });

  it('one download per call', () => {
    downloadCsv('a.csv', 'a');
    downloadCsv('b.csv', 'b');
    expect(clicks.map((click) => click.download)).toEqual(['a.csv', 'b.csv']);
    expect(events).toEqual(['create', 'click', 'revoke', 'create', 'click', 'revoke']);
    expect(document.querySelectorAll('a')).toHaveLength(0);
  });
});
