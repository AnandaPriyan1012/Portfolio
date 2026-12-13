// Keep completion of multi-megabyte camera transfers away from input and
// animation callbacks. Only the two local, single-track camera files are valid.
'use strict';
self.onmessage = async ({data}) => {
  if (!/^(?:departure|road)-(?:wide|tall)\.mp4$/.test(data)) return;
  try {
    const response = await fetch('./garage/art/'+data, {
      priority:data.startsWith('departure') ? 'high' : 'low',
      mode:'same-origin'
    });
    const {body, status} = response;
    if (!body) throw Error('No camera body');
    self.postMessage({body,status,headers:[...response.headers]},[body]);
  } catch {
    self.postMessage(null);
  }
};

