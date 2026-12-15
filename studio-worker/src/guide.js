import video from '../guide/walkthrough.mp4';
import captions from '../guide/captions.vtt';
import handout from '../guide/quick-start.pdf';

// Safari probes the first two bytes before requesting the rest of an MP4.
export function guideAsset(path, request) {
  const headers = new Headers({ 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' });
  const head = request.method === 'HEAD';
  if (path === '/guide/captions.vtt') {
    headers.set('Content-Type', 'text/vtt; charset=utf-8');
    return new Response(head ? null : captions, { headers });
  }
  if (path === '/guide/quick-start.pdf') {
    headers.set('Content-Type', 'application/pdf');
    headers.set('Content-Disposition', 'inline; filename="Zetesis-case-practice.pdf"');
    return new Response(head ? null : handout, { headers });
  }
  if (path !== '/guide/walkthrough.mp4') return new Response(null, { status: 404 });
  headers.set('Content-Type', 'video/mp4');
  headers.set('Accept-Ranges', 'bytes');
  const size = video.byteLength;
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('Range') || '');
  if (!range || head) return new Response(head ? null : video, { headers });
  const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(size - 1, Number(range[2])) : size - 1;
  if (start > end) {
    headers.set('Content-Range', 'bytes */' + size);
    return new Response(null, { headers, status: 416 });
  }
  headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + size);
  return new Response(video.slice(start, end + 1), { headers, status: 206 });
}
