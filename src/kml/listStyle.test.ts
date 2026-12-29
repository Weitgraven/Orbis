// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { visibleRows } from '../library/rows';
import { sanitiseBalloon } from './balloon';
import { parseKml } from './parse';

const hide = '<ListStyle><listItemType>checkHideChildren</listItemType></ListStyle>';
const kml = `<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>D</name>
  <Style id="hidelist">${hide}</Style>
  <Folder><name>Shared</name><styleUrl>#hidelist</styleUrl><Placemark><name>a</name></Placemark></Folder>
  <Folder><name>Inline</name><Style>${hide}</Style><Placemark><name>b</name></Placemark></Folder>
  <Folder><name>Plain</name><Placemark><name>c</name></Placemark></Folder>
</Document></kml>`;

describe('checkHideChildren', () => {
  it('keeps the content of such a folder out of the list, also when it is open', () => {
    const { root } = parseKml(kml);
    const everything = new Set([root.id, ...root.children.map((c) => c.id)]);
    expect(visibleRows([root], everything).map((r) => r.feature.name)).toEqual(['D', 'Shared', 'Inline', 'Plain', 'c']);
    // It is only the list that hides it; the content is still there.
    expect(root.children[0]!.children).toHaveLength(1);
  });
});

describe('scripts in a balloon', () => {
  it('are reported, because they are not run', () => {
    expect(sanitiseBalloon('<div id="clock"></div><script>tick()</script>').scripted).toBe(true);
    expect(sanitiseBalloon('<img src="a.png" onerror="x()">').scripted).toBe(true);
    expect(sanitiseBalloon('<a href=" JavaScript:x()">go</a>').scripted).toBe(true);
    expect(sanitiseBalloon('<p>Write &lt;script&gt; on = javascript:</p>').scripted).toBe(false);
  });
});
