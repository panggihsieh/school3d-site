// Deployment only. The restricted browser key is public in the Pages artifact.
import {readFile,writeFile} from 'node:fs/promises';

const key=process.env.GOOGLE_MAPS_BROWSER_KEY?.trim();
if(key){
 if(!/^[A-Za-z0-9_-]{20,128}$/.test(key))throw Error('Invalid Maps browser key');
 const path='dist/tree/aerial-review.html';
 const html=await readFile(path,'utf8');
 const marker='<meta name="google-maps-browser-key" content="">';
 if(html.split(marker).length!==2)throw Error('Expected one unconfigured Maps meta tag');
 await writeFile(path,html.replace(marker,marker.replace('content=""','content="'+key+'"')));
}
