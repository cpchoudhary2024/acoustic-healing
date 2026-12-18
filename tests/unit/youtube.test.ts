import {describe,it,expect} from 'vitest';
import videos from '@data/listening/youtube.json';
import {existsSync} from 'node:fs';
import {buildCsp} from '@/proxy';
describe('creator listening collection',()=>{
 it('includes both exact user references with creator attribution and local posters',()=>{
  expect(videos.slice(0,2).map(v=>v.id)).toEqual(['13JALR8h0Yg','RG2IK8oRZNA']);
  expect(new Set(videos.map(v=>v.id)).size).toBe(videos.length);
  for(const v of videos){expect(v.id).toMatch(/^[\w-]{11}$/);expect(v.creator).not.toBe('');expect(existsSync('public'+v.poster)).toBe(true);expect(v.sourceUrl).toBe('https://www.youtube.com/watch?v='+v.id);}
 });
 it('permits only the provider embed origin, without weakening script or parent protections',()=>{
  const csp=buildCsp('test',false,false);
  expect(csp).toContain('frame-src https://www.youtube-nocookie.com;');expect(csp).toContain("frame-ancestors 'none'");expect(csp).not.toContain('unsafe-inline');expect(csp).not.toContain('unsafe-eval');
 });
});
