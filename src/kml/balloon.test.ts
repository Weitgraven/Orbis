// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { fillBalloon, sanitiseBalloon } from './balloon';

const feature = { name: 'Pin', description: 'A <i>nice</i> one', extendedData: [{ name: 'owner', label: 'Owner', value: '<Ann>' }] };

describe('fillBalloon', () => {
  it('fills the template and escapes plain values', () => {
    expect(fillBalloon('$[name]: $[description] $[owner/displayName]=$[owner] $[nope]', feature)).toBe('Pin: A <i>nice</i> one Owner=&lt;Ann&gt; $[nope]');
  });
  it('shows name, description and data without a template', () => {
    const html = fillBalloon(undefined, feature);
    expect(html).toContain('<h3>Pin</h3>');
    expect(html).toContain('nice');
    expect(html).toContain('&lt;Ann&gt;');
  });
});

describe('sanitiseBalloon', () => {
  const clean = (html: string) => sanitiseBalloon(html).html;
  it('removes scripts, event handlers and script links', () => {
    const out = clean('<script>alert(1)</script><img src="x" onerror="alert(1)"><a href="javascript:alert(1)">x</a><iframe src="https://a.b"></iframe><form><input></form><style>body{}</style>');
    expect(out).not.toMatch(/script|onerror|iframe|<form|<input|<style/i);
  });
  it('keeps normal formatting and https links', () => {
    expect(clean('<table><tr><td style="color:red">a</td></tr></table><a href="https://example.com">b</a>')).toContain('href="https://example.com"');
  });
  it('holds images back and lists what they need', () => {
    const result = sanitiseBalloon('<img src="https://example.com/a.png"><img src="files/b.png" srcset="https://evil.test/c.png">');
    expect(result.images).toEqual(['https://example.com/a.png', 'files/b.png']);
    expect(result.html).not.toMatch(/ src=|srcset/);
  });
  it('drops CSS that loads from elsewhere', () => {
    expect(clean('<div style="background:url(https://evil.test/x)">a</div>')).not.toContain('evil.test');
  });
});
