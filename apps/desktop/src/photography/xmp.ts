import { colors, type Mark } from './model';
const xmp = 'http://ns.adobe.com/xap/1.0/';
const rdf = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#';
const local = 'urn:dev.fileexplorer:photography:1.0/';
export function readXmp(xml: string): Partial<Mark> {
  if (xml.length > 262144 || /<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error('Unsafe XML');
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('Invalid XML');
  const patch: Partial<Mark> = {};
  const descriptions = doc.getElementsByTagNameNS(rdf, 'Description');
  if (descriptions.length > 128) throw new Error('Excessive XMP descriptions');
  for (const desc of descriptions) {
    const value = (ns: string, key: string) =>
      desc.getAttributeNS(ns, key) ?? desc.getElementsByTagNameNS(ns, key)[0]?.textContent?.trim();
    const rating = value(xmp, 'Rating'),
      color = value(xmp, 'Label'),
      flag = value(local, 'Flag');
    if (rating === '-1') patch.flag = 'Reject';
    else if (rating && /^[0-5]$/.test(rating)) patch.rating = Number(rating);
    if (color === '') patch.color = '';
    const known = colors.find((c) => c.toLowerCase() === color?.toLowerCase());
    if (known) patch.color = known;
    if (flag === 'Pick' || flag === 'Reject' || flag === '') patch.flag = flag;
  }
  if (!Object.keys(patch).length) throw new Error('No supported marks');
  return patch;
}
