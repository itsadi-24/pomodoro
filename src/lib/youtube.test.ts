import { describe, it, expect } from 'vitest';
import { parseYouTubeUrl } from './youtube';

describe('parseYouTubeUrl', () => {
  it('parses watch urls', () => {
    expect(parseYouTubeUrl('https://www.youtube.com/watch?v=jfKfPfyJRdk')).toEqual({ videoId: 'jfKfPfyJRdk' });
  });
  it('parses youtu.be short links', () => {
    expect(parseYouTubeUrl('https://youtu.be/jfKfPfyJRdk?t=3')).toEqual({ videoId: 'jfKfPfyJRdk' });
  });
  it('parses playlist urls', () => {
    expect(parseYouTubeUrl('https://www.youtube.com/playlist?list=PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG')).toEqual({
      playlistId: 'PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG',
    });
  });
  it('parses video plus list', () => {
    expect(parseYouTubeUrl('https://www.youtube.com/watch?v=X1234567890&list=Y')).toEqual({
      videoId: 'X1234567890',
      playlistId: 'Y',
    });
  });
  it('parses music.youtube.com', () => {
    expect(parseYouTubeUrl('https://music.youtube.com/watch?v=jfKfPfyJRdk')).toEqual({ videoId: 'jfKfPfyJRdk' });
  });
  it('parses embed and shorts paths', () => {
    expect(parseYouTubeUrl('https://www.youtube.com/embed/jfKfPfyJRdk')).toEqual({ videoId: 'jfKfPfyJRdk' });
    expect(parseYouTubeUrl('https://www.youtube.com/shorts/jfKfPfyJRdk')).toEqual({ videoId: 'jfKfPfyJRdk' });
  });
  it('rejects other input', () => {
    expect(parseYouTubeUrl('https://example.com')).toBeNull();
    expect(parseYouTubeUrl('hello')).toBeNull();
    expect(parseYouTubeUrl('https://www.youtube.com/')).toBeNull();
  });
});
